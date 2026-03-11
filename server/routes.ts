import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import session from "express-session";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Use session middleware for mock authentication
  // This will be replaced by JWT or real session management later
  app.use(session({
    secret: 'mock-secret',
    resave: false,
    saveUninitialized: false,
  }));

  app.post(api.admin.login.path, async (req, res) => {
    try {
      const input = api.admin.login.input.parse(req.body);
      const user = await storage.getUserByUsername(input.username);
      
      if (!user || user.password !== input.password || user.role !== 'admin') {
        return res.status(401).json({ message: "Invalid credentials or you are not an admin" });
      }

      (req.session as any).userId = user.id;
      res.json({ message: "Login successful", user });
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid request format" });
      } else {
        res.status(500).json({ message: "Internal error" });
      }
    }
  });

  app.post(api.staff.login.path, async (req, res) => {
    try {
      const input = api.staff.login.input.parse(req.body);
      const user = await storage.getUserByUsername(input.username);
      
      if (!user || user.password !== input.password || user.role !== 'staff') {
        return res.status(401).json({ message: "Invalid credentials or you are not a staff member" });
      }

      (req.session as any).userId = user.id;
      res.json({ message: "Login successful", user });
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid request format" });
      } else {
        res.status(500).json({ message: "Internal error" });
      }
    }
  });

  app.get(api.user.me.path, async (req, res) => {
    const userId = (req.session as any).userId;
    if (!userId) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const user = await storage.getUser(userId);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    res.json(user);
  });

  app.post(api.user.logout.path, (req, res) => {
    req.session.destroy((err) => {
      res.json({ message: "Logged out" });
    });
  });

  return httpServer;
}
