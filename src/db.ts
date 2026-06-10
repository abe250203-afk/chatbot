import { PrismaClient } from '@prisma/client';

// Cliente unico de Prisma reutilizado en toda la aplicacion
export const prisma = new PrismaClient();
