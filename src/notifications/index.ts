/**
 * Notifications module exports.
 */

export {
  sendViewNotification,
  notifyLOOfView,
  shouldThrottle,
  getThrottleRemainingMinutes,
  buildEmailSubject,
  buildEmailBody,
  buildEmailHtml,
  type ViewNotificationInput,
  type NotificationResult,
} from './view-notification';
