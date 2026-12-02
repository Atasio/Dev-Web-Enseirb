import { prisma } from "../lib/db.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import type { SignOptions } from "jsonwebtoken";
import type { TokenPayload } from "../interfaces/token.js";
import { HttpError } from "../errors/HttpError.js";

const saltRounds = 10;

function generateAccessToken(userId: number) {
  return jwt.sign({ id: userId }, process.env.AUTH_SECRET!, {
    expiresIn: process.env.AUTH_SECRET_EXPIRES_IN as SignOptions["expiresIn"],
  });
}

function generateRefreshToken(userId: number) {
  return jwt.sign({ id: userId }, process.env.AUTH_REFRESH_SECRET!, {
    expiresIn: process.env.AUTH_REFRESH_SECRET_EXPIRES_IN as SignOptions["expiresIn"],
  });
}

async function register(email: string, password: string) {
  // Check if the user already exists
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    throw new HttpError(409, "EMAIL_ALREADY_USED", "Cette adresse e-mail est déjà utilisée.");
  }

  const hashedPassword = await bcrypt.hash(password, saltRounds);


  // Create a new user
  const newUser = await prisma.user.create({
    data: {
      email,
      passwordHash: hashedPassword,
    },
  });

  return newUser;
}

async function login(email: string, password: string) {
  // Find the user by email
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    throw new HttpError(404, "USER_NOT_FOUND", "Utilisateur introuvable.");
  }

  // Compare the provided password with the stored hash
  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

  if (!isPasswordValid) {
    throw new HttpError(401, "INVALID_PASSWORD", "Mot de passe incorrect.");
  }

  // Generate the access token and the refresh token
  const accessToken = generateAccessToken(user.id);
  const refreshToken = generateRefreshToken(user.id);

  return { user, accessToken, refreshToken };
}

async function refreshToken(refreshToken: string) {
  // Verify the signature and the expiration of the refresh token
  let payload: TokenPayload;
  try {
    payload = jwt.verify(refreshToken, process.env.AUTH_REFRESH_SECRET!) as TokenPayload;
  } catch {
    throw new HttpError(401, "INVALID_REFRESH_TOKEN", "Refresh token invalide.");
  }

  // Find the user linked to the refresh token
  const user = await prisma.user.findUnique({
    where: { id: payload.id },
  });

  if (!user) {
    throw new HttpError(401, "INVALID_REFRESH_TOKEN", "Refresh token invalide.");
  }

  // Generate a new access token
  return generateAccessToken(user.id);
}

export const authService = { register, login, refreshToken };
