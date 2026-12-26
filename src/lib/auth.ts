import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
import type { Adapter, AdapterUser } from "next-auth/adapters";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";

const credentialsSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(256),
});

function permissionsFromJson(value: Prisma.JsonValue): string[] {
  const parsed = z.array(z.string()).safeParse(value);
  if (!parsed.success) {
    throw new Error("Role permissions must be an array of strings.");
  }
  return parsed.data;
}

const baseAdapter = PrismaAdapter(prisma);

const adapter: Adapter = {
  ...baseAdapter,
  createUser: async (user: Omit<AdapterUser, "id">) => {
    const viewerRole = await prisma.role.findUnique({
      where: { name: "Viewer" },
      select: { id: true },
    });

    if (!viewerRole) {
      throw new Error("The Viewer role must be seeded before Google sign-in is enabled.");
    }

    return prisma.user.create({
      data: {
        email: user.email.toLowerCase(),
        name: user.name ?? user.email,
        emailVerified: user.emailVerified,
        image: user.image,
        roleId: viewerRole.id,
      },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        image: true,
      },
    });
  },
};

const googleProviders =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? [
        GoogleProvider({
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        }),
      ]
    : [];

export const authOptions: NextAuthOptions = {
  adapter,
  session: { strategy: "jwt" },
  providers: [
    CredentialsProvider({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email.toLowerCase() },
          include: { role: true },
        });

        if (!user?.isActive || !user.passwordHash) {
          return null;
        }

        const passwordMatches = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!passwordMatches) {
          return null;
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role.name,
          permissions: permissionsFromJson(user.role.permissions),
          departmentId: user.departmentId,
        };
      },
    }),
    ...googleProviders,
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) {
        const currentUser = await prisma.user.findUnique({
          where: { id: user.id },
          include: { role: true },
        });

        if (!currentUser || !currentUser.isActive) {
          token.role = undefined;
          token.permissions = [];
          token.departmentId = null;
          return token;
        }

        token.role = currentUser.role.name;
        token.permissions = permissionsFromJson(currentUser.role.permissions);
        token.departmentId = currentUser.departmentId;
      }

      return token;
    },
    async session({ session, token }) {
      session.user.id = token.sub ?? "";
      session.user.role = token.role ?? "";
      session.user.permissions = token.permissions ?? [];
      session.user.departmentId = token.departmentId ?? null;
      return session;
    },
  },
};
