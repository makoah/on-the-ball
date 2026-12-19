import nodemailer from "nodemailer";

const user = process.env.MAIL_USER, pass = process.env.MAIL_PASSWORD?.replace(/\s/g, "");
export const hasMail = !!user && !!pass;

/** Verstuurt gewone tekst. Zonder MAIL_HOST gaat het via Gmail. */
export async function sendMail(to: string, subject: string, text: string) {
  const port = Number(process.env.MAIL_PORT ?? 465);
  const t = nodemailer.createTransport({ host: process.env.MAIL_HOST ?? "smtp.gmail.com", port, secure: port === 465, requireTLS: port !== 465 && !process.env.MAIL_PLAIN, auth: { user, pass }, connectionTimeout: 10_000, socketTimeout: 15_000 });
  await t.sendMail({ from: { name: "Aftrap '94", address: process.env.MAIL_FROM ?? user! }, to: { name: "", address: to }, subject, text });
}
