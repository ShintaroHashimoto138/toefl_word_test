const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  const users = ["Shinta", "Marika"];

  for (const name of users) {
    const user = await prisma.user.upsert({
      where: { name },
      update: {},
      create: { name }
    });

    await prisma.userSetting.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        enToJaCount: 10,
        jaToEnCount: 10
      }
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
