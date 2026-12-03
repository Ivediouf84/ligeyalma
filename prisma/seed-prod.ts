import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function avatarDataUrl(initials: string, bg: string, fg = "#ffffff") {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" rx="64" fill="${bg}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="46" fill="${fg}">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

async function main() {
  const email = (process.env.ADMIN_EMAIL || "admin@ligeyalma.sn").toLowerCase().trim();
  const phone = (process.env.ADMIN_PHONE || "").trim();
  const password = process.env.ADMIN_PASSWORD || "";

  if (!phone || password.length < 12) {
    throw new Error(
      "Variables ADMIN_PHONE et ADMIN_PASSWORD (>= 12 caractères) obligatoires pour le seed production."
    );
  }

  console.log("Initialisation production Ligéyalma sur Supabase PostgreSQL...");

  await prisma.appSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      maintenanceMode: false,
      allowRegistrations: true,
      requireGpsForOnline: true,
      freeMaxMessages: 10,
      freeMaxPublications: 10,
      freeMaxProposals: 10,
      freeMaxFavorites: 10,
      priceTalentFcfa: 1000,
      priceParticulierFcfa: 1000,
      priceEntrepriseFcfa: 5000,
    },
  });

  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.user.upsert({
    where: { email },
    update: {
      isAdmin: true,
      isVerified: true,
      isSuspended: false,
      plan: "ENTREPRISE_5000",
    },
    create: {
      email,
      passwordHash,
      fullName: "Admin Ligéyalma",
      phone,
      avatarUrl: avatarDataUrl("AL", "#062514", "#4ade80"),
      role: "BOTH",
      plan: "ENTREPRISE_5000",
      region: "Dakar",
      department: "Dakar-Plateau",
      city: "Dakar-Plateau",
      neighborhood: "Plateau Centre",
      lat: 14.6708,
      lng: -17.4381,
      isOnline: false,
      isVerified: true,
      isAdmin: true,
    },
  });

  console.log(`Initialisation production terminée ! Admin prêt : ${email} (${phone})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
