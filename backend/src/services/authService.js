"use strict";

const userRepository = require("../repositories/userRepository");
const { hashPassword, verifyPassword } = require("../lib/passwords");
const { signToken } = require("../lib/tokens");
const { ApiError } = require("../lib/errors");

/** Maps a User row to the approved `User` response schema. Never exposes passwordHash. */
function toPublicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

/**
 * Registers an applicant. Role is fixed to APPLICANT here regardless of any
 * client input (the Zod schema is strict, so no role field can even arrive).
 */
async function register(dto) {
  const existing = await userRepository.findByEmail(dto.email);
  if (existing) {
    throw ApiError.conflict("Email already registered");
  }

  const passwordHash = await hashPassword(dto.password);

  const profile = {};
  if (dto.phone !== undefined) profile.phone = dto.phone;
  if (dto.dateOfBirth !== undefined) profile.dateOfBirth = new Date(`${dto.dateOfBirth}T00:00:00.000Z`);
  if (dto.address !== undefined) profile.address = dto.address;

  let user;
  try {
    user = await userRepository.createApplicantWithProfile({
      name: dto.name,
      email: dto.email,
      passwordHash,
      profile,
    });
  } catch (err) {
    // Unique-violation race with a concurrent registration for the same email.
    if (err && err.code === "P2002") {
      throw ApiError.conflict("Email already registered");
    }
    throw err;
  }

  return { token: signToken(user), tokenType: "Bearer", user: toPublicUser(user) };
}

async function login(dto) {
  const user = await userRepository.findByEmail(dto.email);
  if (!user) {
    // Same error for unknown email and wrong password: do not reveal which failed.
    throw ApiError.unauthenticated("Invalid email or password");
  }
  const ok = await verifyPassword(dto.password, user.passwordHash);
  if (!ok) {
    throw ApiError.unauthenticated("Invalid email or password");
  }
  return { token: signToken(user), tokenType: "Bearer", user: toPublicUser(user) };
}

async function getMe(userId) {
  const user = await userRepository.findByIdWithProfile(userId);
  if (!user) {
    throw ApiError.unauthenticated();
  }
  return toPublicUser(user);
}

module.exports = { register, login, getMe, toPublicUser };
