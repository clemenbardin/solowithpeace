const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const FeatureFlag = require('../models/FeatureFlag');
const { authSuccessTotal } = require('../metrics');

const router = express.Router();
const { JWT_SECRET } = process.env;

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET est requis : définissez-le dans l’environnement (voir .env.example)');
}

function getGoogleClient() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {return null;}
  return { clientId, client: new OAuth2Client(clientId) };
}

function buildInitials(name) {
  return name.trim().split(/\s+/).map((n) => n[0]).join('').toUpperCase().slice(0, 2);
}

function signSessionToken(user) {
  return jwt.sign(
    { id: user._id.toString(), email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function publicUser(user) {
  return {
    id: user._id,
    email: user.email,
    name: user.name,
    role: user.role,
    avatar_initials: user.avatar_initials,
  };
}

async function enforceMaintenance(user) {
  if (user.role === 'Admin') {return null;}
  const maintenanceFlag = await FeatureFlag.findOne({ key: 'maintenance_mode' });
  if (maintenanceFlag && maintenanceFlag.enabled) {
    return 'Le site est actuellement en maintenance. Veuillez réessayer plus tard.';
  }
  return null;
}

const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token manquant' });
  }
  const token = authHeader.split(' ')[1];
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Token invalide ou expiré' });
  }
};

router.post('/register', async (req, res) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Email, mot de passe et nom requis' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Le mot de passe doit faire au moins 6 caractères' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(400).json({ error: 'Cet email est déjà utilisé' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const initials = buildInitials(name);

    const newUser = await User.create({
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      name: name.trim(),
      role: 'Voyageur',
      avatar_initials: initials,
      authProvider: 'local',
    });

    const token = signSessionToken(newUser);
    res.status(201).json({ token, user: publicUser(newUser) });
  } catch (err) {
    console.error('[register]', err);
    res.status(500).json({ error: "Erreur lors de l'inscription" });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email et mot de passe requis' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user || !user.password) {
      return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
    }

    const maintenanceError = await enforceMaintenance(user);
    if (maintenanceError) {
      return res.status(503).json({ error: maintenanceError });
    }

    authSuccessTotal.inc();

    const token = signSessionToken(user);
    res.json({ token, user: publicUser(user) });
  } catch (err) {
    console.error('[login]', err);
    res.status(500).json({ error: 'Erreur lors de la connexion' });
  }
});

router.post('/google', async (req, res) => {
  try {
    const google = getGoogleClient();
    if (!google) {
      return res.status(503).json({ error: 'Authentification Google non configurée' });
    }

    const { idToken } = req.body;
    if (!idToken || typeof idToken !== 'string') {
      return res.status(400).json({ error: 'idToken Google requis' });
    }

    let ticket;
    try {
      ticket = await google.client.verifyIdToken({
        idToken,
        audience: google.clientId,
      });
    } catch (verifyErr) {
      console.error('[google] verifyIdToken', verifyErr.message);
      return res.status(401).json({ error: 'Token Google invalide ou expiré' });
    }

    const payload = ticket.getPayload();
    if (!payload) {
      return res.status(401).json({ error: 'Token Google invalide' });
    }

    const { sub: googleId, email, name, email_verified: emailVerified, iss } = payload;
    const allowedIssuers = ['accounts.google.com', 'https://accounts.google.com'];
    if (!googleId || !email || !allowedIssuers.includes(iss)) {
      return res.status(401).json({ error: 'Claims Google incomplets ou émetteur invalide' });
    }
    if (emailVerified === false) {
      return res.status(401).json({ error: 'Email Google non vérifié' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const displayName = (name && name.trim()) || normalizedEmail.split('@')[0];

    let user = await User.findOne({ googleId });
    if (!user) {
      user = await User.findOne({ email: normalizedEmail });
      if (user) {
        user.googleId = googleId;
        if (user.authProvider !== 'google') {
          user.authProvider = user.password ? 'local' : 'google';
        }
        if (!user.name) {user.name = displayName;}
        if (!user.avatar_initials) {user.avatar_initials = buildInitials(displayName);}
        await user.save();
      } else {
        user = await User.create({
          email: normalizedEmail,
          googleId,
          name: displayName,
          role: 'Voyageur',
          avatar_initials: buildInitials(displayName),
          authProvider: 'google',
        });
      }
    }

    const maintenanceError = await enforceMaintenance(user);
    if (maintenanceError) {
      return res.status(503).json({ error: maintenanceError });
    }

    authSuccessTotal.inc();

    const token = signSessionToken(user);
    res.json({ token, user: publicUser(user) });
  } catch (err) {
    console.error('[google]', err);
    res.status(500).json({ error: 'Erreur lors de la connexion Google' });
  }
});

router.post('/logout', (req, res) => {
  res.json({ message: 'Déconnexion réussie' });
});

router.get('/me', verifyToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {return res.status(404).json({ error: 'Utilisateur non trouvé' });}
    res.json(user);
  } catch (err) {
    console.error('[me]', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

const verifyAdmin = (req, res, next) => {
  verifyToken(req, res, () => {
    if (req.user.role !== 'Admin') {
      return res.status(403).json({ error: 'Accès administrateur requis' });
    }
    next();
  });
};

module.exports = { router, verifyToken, verifyAdmin };