import nodemailer from 'nodemailer';
import { config } from './config.js';
const tx = config.smtp ? nodemailer.createTransport(config.smtp) : null;
export const canMail = !!tx;
export async function mail(msg) {
  if (!tx) return false;
  try { await tx.sendMail({ from: config.mailFrom, ...msg }); return true; } catch (e) { console.error('mail failed:', e.message); return false; }
}
