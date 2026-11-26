"use strict";

const officerService = require("../services/officerService");
const { applicationToApi } = require("../lib/serializers");

async function list(req, res) {
  const result = await officerService.listAssignedApplications(req.user, req.validatedQuery);
  res.status(200).json(result);
}

async function getDetail(req, res) {
  const detail = await officerService.getAssignedApplication(req.user, req.params.applicationId);
  res.status(200).json(detail);
}

async function review(req, res) {
  const item = await officerService.reviewException(
    req.user,
    req.params.applicationId,
    req.params.checklistItemId,
    req.body
  );
  res.status(200).json(item);
}

module.exports = { list, getDetail, review };
