"use strict";

const prisma = require("../lib/prisma");

/**
 * Data access for User and Applicant. Keeps Prisma queries out of services
 * and controllers.
 */
const userRepository = {
  async findByEmail(email) {
    return prisma.user.findUnique({ where: { email } });
  },

  async findByIdWithProfile(id) {
    return prisma.user.findUnique({
      where: { id },
      include: { applicant: true },
    });
  },

  /**
   * Creates a User (role fixed to APPLICANT server-side) and the optional
   * Applicant profile atomically. `profile` carries phone/dateOfBirth/address
   * only when provided.
   */
  async createApplicantWithProfile({ name, email, passwordHash, profile }) {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name, email, passwordHash, role: "APPLICANT" },
      });
      if (profile && Object.keys(profile).length > 0) {
        await tx.applicant.create({ data: { userId: user.id, ...profile } });
      }
      return user;
    });
  },

  async createUser({ name, email, passwordHash, role }) {
    return prisma.user.create({ data: { name, email, passwordHash, role } });
  },

  async deleteById(id) {
    return prisma.user.delete({ where: { id } });
  },
};

module.exports = userRepository;
