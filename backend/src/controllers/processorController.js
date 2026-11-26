"use strict";

const processorService = require("../services/processorService");

async function list(req, res) {
  const result = await processorService.listActiveApplications(req.user, req.validatedQuery);
  res.status(200).json(result);
}

async function getDetail(req, res) {
  const detail = await processorService.getApplicationDetail(req.user, req.params.applicationId);
  res.status(200).json(detail);
}

async function transition(req, res) {
  const result = await processorService.transition(req.user, req.params.applicationId, req.body);
  res.status(200).json(result);
}

module.exports = { list, getDetail, transition };
