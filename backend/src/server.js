"use strict";

require("./tracing");
const { buildApp } = require("./app");
const env = require("./config/env");
const logger = require("./logger");

const app = buildApp();

app.listen(env.PORT, () => {
  logger.info(`haven-backend listening on http://localhost:${env.PORT}`);
});
