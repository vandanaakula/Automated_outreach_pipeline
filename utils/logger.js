const chalk = require('chalk');
const config = require('../config');

function info(message) {
  console.log(chalk.blue('ℹ INFO: ') + message);
}

function success(message) {
  console.log(chalk.green('✔ SUCCESS: ') + message);
}

function warning(message) {
  console.log(chalk.yellow('⚠ WARNING: ') + message);
}

function error(message, err = null) {
  console.error(chalk.red('✖ ERROR: ') + message);
  if (err && config.logLevel === 'debug') {
    console.error(err);
  }
}

function debug(message) {
  if (config.logLevel === 'debug') {
    console.log(chalk.gray('⚙ DEBUG: ') + message);
  }
}

module.exports = {
  info,
  success,
  warning,
  error,
  debug
};
