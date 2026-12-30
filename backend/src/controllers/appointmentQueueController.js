const queueService = require("../services/appointmentQueueService");
const appointmentService = require("../services/appointmentService");
const env = require("../config/env");

function handle(operation, dispatchAfterCommit = false) {
  return async (request, response, next) => {
    try {
      const result = await operation(request, response);
      if (dispatchAfterCommit) response.locals.triggerAppointmentOutbox?.();
      return response.json(result);
    }
    catch (error) {
      if (error instanceof appointmentService.AppointmentError) return response.status(error.status).json({ error: { code: error.code, message: error.message } });
      return next(error);
    }
  };
}

module.exports = {
  patient: handle((_request, response) => queueService.patientAppointmentQueue(response.locals.database, response.locals.user, response.locals.params.appointmentId)),
  doctor: handle((_request, response) => {
    const timeZone = response.locals.applicationTimezone || env.APPLICATION_TIMEZONE;
    return queueService.appointmentQueue(response.locals.database, response.locals.user, null, response.locals.query.date || new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date()), timeZone);
  }),
  receptionist: handle((_request, response) => queueService.appointmentQueue(response.locals.database, response.locals.user, response.locals.query.doctor_id || null, response.locals.query.date, response.locals.applicationTimezone || env.APPLICATION_TIMEZONE)),
  checkIn: handle((_request, response) => queueService.checkIn(response.locals.database, response.locals.user, response.locals.params.appointmentId, response.locals.applicationTimezone || env.APPLICATION_TIMEZONE), true),
  noShow: handle((_request, response) => queueService.markNoShow(response.locals.database, response.locals.user, response.locals.params.appointmentId, response.locals.applicationTimezone || env.APPLICATION_TIMEZONE)),
  callNext: handle((_request, response) => queueService.callNext(response.locals.database, response.locals.user, response.locals.query.date, response.locals.applicationTimezone || env.APPLICATION_TIMEZONE), true),
  async complete(request, response, next) {
    try {
      const appointment = await appointmentService.completeAppointment(response.locals.database, response.locals.user, response.locals.params.appointmentId);
      return response.json(appointment);
    } catch (error) {
      if (error instanceof appointmentService.AppointmentError) return response.status(error.status).json({ error: { code: error.code, message: error.message } });
      return next(error);
    }
  },
};
