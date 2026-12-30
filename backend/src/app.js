const cors = require("cors");
const express = require("express");
const { clerkMiddleware } = require("@clerk/express");
const { errorHandler, notFoundHandler } = require("./middleware/errorHandlers");
const healthRoutes = require("./routes/healthRoutes");
const userRoutes = require("./routes/userRoutes");
const patientRoutes = require("./routes/patientRoutes");
const doctorRoutes = require("./routes/doctorRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");
const appointmentQueueRoutes = require("./routes/appointmentQueueRoutes");
const { getClerkProfile } = require("./middleware/auth");
const env = require("./config/env");
const { createEmailNotificationService } = require("./services/emailNotificationService");
const { createSmsNotificationService } = require("./services/smsNotificationService");
const { createAppointmentReminderService } = require("./services/appointmentReminderService");
const reminderRoutes = require("./routes/reminderRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const { createStripeService } = require("./services/stripeService");
const { createPaymentService } = require("./services/paymentService");
const { createNotificationDeliveryService } = require("./services/notificationDeliveryService");
const notificationRecoveryRoutes = require("./routes/notificationRecoveryRoutes");
const inAppNotificationRoutes = require("./routes/inAppNotificationRoutes");
const assistantRoutes = require("./routes/assistantRoutes");
const { createInAppNotificationService } = require("./services/inAppNotificationService");
const { createAssistedRescheduleNotificationService } = require("./services/assistedRescheduleNotificationService");
const { createAppointmentNotificationOutboxService } = require("./services/appointmentNotificationOutboxService");
const { createAssistantActionService } = require("./services/assistantActionService");
const { DEFAULT_APPLICATION_TIME_ZONE } = require("./utils/schedulingTime");

function createApp({ database, frontendOrigin, applicationTimezone, emailNotificationService = createEmailNotificationService({ config: env }), smsNotificationService = createSmsNotificationService({ config: env }), notificationDeliveryService, inAppNotificationService, reminderService, reminderSecret = env.REMINDER_CRON_SECRET, notificationRecoverySecret = env.NOTIFICATION_RECOVERY_CRON_SECRET, stripeService, paymentService, assistantEngine, paymentConfig = env, clerkAuthMiddleware = clerkMiddleware(), clerkProfileResolver = getClerkProfile }) {
  if (!database || typeof database.query !== "function") {
    throw new TypeError("A PostgreSQL database pool is required");
  }

  const app = express();
  const timeZone = applicationTimezone || env.APPLICATION_TIMEZONE || DEFAULT_APPLICATION_TIME_ZONE;
  const stripe = stripeService || createStripeService({ config: paymentConfig });
  const notificationDeliveries = notificationDeliveryService || createNotificationDeliveryService({ database, emailNotificationService, smsNotificationService, timeZone });
  const inAppNotifications = inAppNotificationService || createInAppNotificationService({ database });
  const appointmentNotificationOutbox = createAppointmentNotificationOutboxService({
    database,
    notificationDeliveryService: notificationDeliveries,
    inAppNotificationService: inAppNotifications,
  });
  const assistedRescheduleNotifications = createAssistedRescheduleNotificationService({
    database,
    notificationDeliveryService: notificationDeliveries,
    inAppNotificationService: inAppNotifications,
    frontendOrigin: frontendOrigin || env.FRONTEND_ORIGIN,
  });
  const triggerAppointmentOutbox = () => appointmentNotificationOutbox.trigger();
  const triggerAssistedRescheduleNotifications = () => {
    setImmediate(() => {
      assistedRescheduleNotifications.run().catch((_error) => console.error("Immediate assisted reschedule notification dispatch failed", { reason: "recovery_error" }));
    });
  };
  let assistantActions;
  const payments = paymentService || createPaymentService({
    database,
    stripe,
    emailNotificationService,
    notificationDeliveryService: notificationDeliveries,
    inAppNotificationService: inAppNotifications,
    frontendOrigin: frontendOrigin || env.FRONTEND_ORIGIN,
    timeZone,
    onPaidBookingCommitted: triggerAppointmentOutbox,
    reconcileAssistantAction: (id, outcome) => outcome.startsWith("refund:")
      ? assistantActions?.reconcileRefund(id, outcome.slice(7))
      : assistantActions?.reconcileCheckout(id, outcome),
  });
  assistantActions = createAssistantActionService({ database, paymentService: payments, timeZone: applicationTimezone || process.env.APPLICATION_TIMEZONE || "Asia/Kolkata" });

  app.use(cors({ origin: frontendOrigin, credentials: true }));
  app.use("/api/v1/payments/webhook", paymentRoutes({ service: payments, webhook: true, onWebhookCommitted: triggerAppointmentOutbox }));
  app.use(clerkAuthMiddleware);
  app.use(express.json());
  app.use((_request, response, next) => {
    response.locals.database = database;
    response.locals.paymentService = payments;
    response.locals.clerkProfileResolver = clerkProfileResolver;
    response.locals.applicationTimezone = timeZone;
    response.locals.assistantEngine = assistantEngine;
    response.locals.assistantActionService = assistantActions;
    response.locals.emailNotificationService = emailNotificationService;
    response.locals.notificationDeliveryService = notificationDeliveries;
    response.locals.inAppNotificationService = inAppNotifications;
    response.locals.triggerAppointmentOutbox = triggerAppointmentOutbox;
    response.locals.triggerAssistedRescheduleNotifications = triggerAssistedRescheduleNotifications;
    next();
  });
  app.use("/api/v1", healthRoutes);
  app.use("/api/v1/internal/reminders", reminderRoutes({
    service: reminderService || createAppointmentReminderService({ database, emailNotificationService, inAppNotificationService: inAppNotifications, notificationDeliveryService: notificationDeliveries, timeZone }),
    secret: reminderSecret,
  }));
  app.use("/api/v1/internal/notification-deliveries", notificationRecoveryRoutes({
    service: notificationDeliveries,
    appointmentNotificationOutboxService: appointmentNotificationOutbox,
    assistedRescheduleService: assistedRescheduleNotifications,
    inAppNotificationService: inAppNotifications,
    secret: notificationRecoverySecret,
  }));
  app.use("/api/v1/payments", paymentRoutes({ service: payments }));
  app.use("/api/v1/users", userRoutes);
  app.use("/api/v1/patients", patientRoutes);
  app.use("/api/v1/doctors", doctorRoutes);
  app.use("/api/v1/appointments", appointmentRoutes);
  app.use("/api/v1/queue", appointmentQueueRoutes);
  app.use("/api/v1/notifications", inAppNotificationRoutes);
  app.use("/api/v1/assistant", (_request, response, next) => {
    response.locals.applicationTimezone = applicationTimezone;
    next();
  }, assistantRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);

  app.locals.startNotificationDispatch = () => {
    void appointmentNotificationOutbox.start();
    triggerAppointmentOutbox();
    triggerAssistedRescheduleNotifications();
  };

  return app;
}

module.exports = { createApp };
