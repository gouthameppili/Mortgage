"use strict";

const copilotService = require("../services/copilotService");

/**
 * HTTP layer for the Copilot tag. No business logic here; the service owns
 * authorization, AI orchestration and persistence.
 */
async function list(req, res) {
  const result = await copilotService.getConversation(req.user, req.params.applicationId, req.validatedQuery);
  res.status(200).json(result);
}

async function ask(req, res) {
  const result = await copilotService.ask(req.user, req.params.applicationId, req.body.message);
  res.status(200).json(result);
}

module.exports = { list, ask };
