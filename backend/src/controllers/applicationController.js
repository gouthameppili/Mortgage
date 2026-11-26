"use strict";

const applicationService = require("../services/applicationService");

async function create(req, res) {
  const application = await applicationService.createApplication(req.user, req.body);
  const { applicationToApi } = require("../lib/serializers");
  res.status(201).json(applicationToApi(application));
}

async function list(req, res) {
  const result = await applicationService.listOwnApplications(req.user, req.validatedQuery);
  res.status(200).json(result);
}

async function getOwn(req, res) {
  const detail = await applicationService.getOwnApplication(req.user, req.params.applicationId);
  res.status(200).json(detail);
}

async function submit(req, res) {
  const detail = await applicationService.submit(req.user, req.params.applicationId);
  res.status(200).json(detail);
}

async function stageHistory(req, res) {
  const result = await applicationService.getStageHistory(req.user, req.params.applicationId);
  res.status(200).json(result);
}

module.exports = { create, list, getOwn, submit, stageHistory };
