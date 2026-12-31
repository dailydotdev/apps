// Libraries that name their chunks add every name to the webpack runtime, which
// each page loads. react-syntax-highlighter alone names 192.
module.exports = (source) =>
  source.replace(/\/\*\s*webpackChunkName:[^*]*\*\//g, '');
