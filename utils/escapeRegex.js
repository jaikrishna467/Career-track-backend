/**
 * Escapes special regular expression characters in user-supplied search strings
 * to prevent regex syntax errors and ReDoS attacks in MongoDB $regex queries.
 */
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = escapeRegex;
