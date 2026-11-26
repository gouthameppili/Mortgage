"use strict";

const express = require("express");
const cors = require("cors");
const pinoHttp = require("pino-http");
const { randomUUID } = require("node:crypto");

const logger = require("./logger");
const routes = require("./routes");
const { errorHandler, notFoundHandler } = require("./middleware/errors");

function buildApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(cors());
  app.use(express.json());
  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const existing = req.headers["x-request-id"];
        if (existing) return existing;
        const id = randomUUID();
        res.setHeader("X-Request-Id", id);
        return id;
      },
    })
  );

  app.use("/api", routes);

  // Unknown routes -> approved NOT_FOUND envelope.
  app.use(notFoundHandler);

  app.use(errorHandler);
  return app;
}

module.exports = { buildApp };
