import bcrypt from "bcrypt";
import { prisma } from "../src/lib/db.js";

// Compte de démonstration (documenté dans le README)
const DEMO_EMAIL = "demo@seenflix.dev";
const DEMO_PASSWORD = "demo1234";

const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

// upsert : relancer le seed ne crée pas de doublon, il remet juste le mot de passe
await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: { passwordHash },
    create: { email: DEMO_EMAIL, passwordHash },
});

console.log(`Compte démo prêt : ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
await prisma.$disconnect();