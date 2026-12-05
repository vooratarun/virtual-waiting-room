function eventKeys(eventId) {
  // The {eventId} hash tag places all event keys in one Redis Cluster slot.
  const tag = `{${eventId}}`;
  return {
    queue: `queue:${tag}`,
    admitted: `admitted:${tag}`,
    active: `active:${tag}`,
    sequence: `sequence:${tag}`
  };
}

module.exports = { eventKeys };
