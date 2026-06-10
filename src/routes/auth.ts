import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../db';

export const authRouter = Router();

authRouter.get('/login', (req, res) => {
  if (req.session.userId) return res.redirect('/');
  res.render('login', { title: 'Iniciar sesion', error: req.query.error, layout: false });
});

authRouter.post('/login', async (req, res) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({ where: { email: String(email || '').toLowerCase().trim() } });
  if (!user) {
    return res.redirect('/login?error=Credenciales invalidas');
  }

  const valid = await bcrypt.compare(String(password || ''), user.passwordHash);
  if (!valid) {
    return res.redirect('/login?error=Credenciales invalidas');
  }

  req.session.userId = user.id;
  req.session.userName = user.name;
  res.redirect('/');
});

authRouter.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});
