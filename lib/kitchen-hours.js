'use strict';

function validKitchenInterval(interval) {
  return Boolean(interval && /^([01]\d|2[0-3]):[0-5]\d$/.test(interval.open)
    && (/^([01]\d|2[0-3]):[0-5]\d$/.test(interval.close) || interval.close === '24:00')
    && interval.open < interval.close);
}

function isWithinDeliveryHours(settings, date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: settings.timezone,
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date).map((part) => [part.type, part.value]));
  const interval = settings.hours[String(parts.weekday || '').toLowerCase()];
  if (!validKitchenInterval(interval)) return false;
  const currentTime = `${parts.hour}:${parts.minute}`;
  return currentTime >= interval.open && currentTime < interval.close;
}

module.exports = { validKitchenInterval, isWithinDeliveryHours };
