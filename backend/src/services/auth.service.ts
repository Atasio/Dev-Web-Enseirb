import { prisma } from "../lib/db.js";
import bcrypt from "bcrypt";

const saltRounds = 10;

async function register(email: string, password: string) {
  // Check if the user already exists
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    throw new Error("User already exists");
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
    throw new Error("User not found");
  }

  // Compare the provided password with the stored hash
  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

  if (!isPasswordValid) {
    throw new Error("Invalid password");
  }

  return user;
}

export const authService = { register, login };