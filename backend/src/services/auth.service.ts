import { prisma } from "../lib/db.js";
import bcrypt from "bcrypt";
import { createHash, randomUUID } from "node:crypto";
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
  // jti : garantit un token unique même émis deux fois dans la même seconde
  return jwt.sign({ id: userId }, process.env.AUTH_REFRESH_SECRET!, {
    jwtid: randomUUID(),
    expiresIn: process.env.AUTH_REFRESH_SECRET_EXPIRES_IN as SignOptions["expiresIn"],
  });
}

// Seul le hash du refresh token est stocké en base
function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

// Ne jamais exposer passwordHash
function toPublicUser(user: { id: number; email: string; createdAt: Date }) {
  return { id: user.id, email: user.email, createdAt: user.createdAt };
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

  return toPublicUser(newUser);
}

// Génère un refresh token et l'enregistre (hashé) en base
async function issueRefreshToken(userId: number) {
  const refreshToken = generateRefreshToken(userId);
  const { exp } = jwt.decode(refreshToken) as { exp: number };
  await prisma.refreshToken.create({
    data: { userId, tokenHash: hashToken(refreshToken), expiresAt: new Date(exp * 1000) },
  });
  return refreshToken;
}

// Hash factice : on compare toujours un mot de passe, même si l'email est inconnu (temps de réponse homogène)
const DUMMY_HASH = bcrypt.hashSync("dummy-password", saltRounds);

async function login(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email },
  });

  // Même réponse (401) pour un email inconnu et un mauvais mot de passe : on ne révèle pas quels emails existent
  const isPasswordValid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !isPasswordValid) {
    throw new HttpError(401, "INVALID_CREDENTIALS", "Email ou mot de passe incorrect.");
  }

  const accessToken = generateAccessToken(user.id);
  const refreshToken = await issueRefreshToken(user.id);

  return { user: toPublicUser(user), accessToken, refreshToken };
}

// Rotation : l'ancien refresh token est consommé (supprimé) et remplacé par un nouveau
async function refreshToken(refreshToken: string) {
  const invalid = () => new HttpError(401, "INVALID_REFRESH_TOKEN", "Refresh token invalide.");

  let payload: TokenPayload;
  try {
    payload = jwt.verify(refreshToken, process.env.AUTH_REFRESH_SECRET!) as TokenPayload;
  } catch {
    throw invalid();
  }

  // Suppression atomique : un refresh token ne peut servir qu'une fois (rejeu ou token révoqué -> 401)
  const { count } = await prisma.refreshToken.deleteMany({
    where: { tokenHash: hashToken(refreshToken), expiresAt: { gt: new Date() } },
  });
  if (count === 0) throw invalid();

  const user = await prisma.user.findUnique({ where: { id: payload.id } });
  if (!user) throw invalid();

  return {
    accessToken: generateAccessToken(user.id),
    refreshToken: await issueRefreshToken(user.id),
  };
}

// Révoque le refresh token (idempotent)
async function logout(refreshToken: string) {
  await prisma.refreshToken.deleteMany({ where: { tokenHash: hashToken(refreshToken) } });
}

export const authService = { register, login, refreshToken, logout };
