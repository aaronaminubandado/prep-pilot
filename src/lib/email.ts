import nodemailer from "nodemailer";

export type SendQuizEmailInput = {
  to: string;
  studentName: string;
  lessonTitle: string;
  quizUrl: string;
};

export type SendQuizEmailResult = {
  mode: "smtp" | "logged";
  sent: number;
};

export async function sendQuizEmails(
  messages: SendQuizEmailInput[],
): Promise<SendQuizEmailResult> {
  const host = process.env.SMTP_HOST?.trim();
  if (!host) {
    for (const message of messages) {
      console.info(
        `[email:logged] to=${message.to} subject=Quiz link for ${message.lessonTitle} url=${message.quizUrl}`,
      );
    }
    return { mode: "logged", sent: messages.length };
  }

  const transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const from = process.env.SMTP_FROM ?? "Prep Pilot <noreply@example.com>";
  let sent = 0;
  for (const message of messages) {
    await transporter.sendMail({
      from,
      to: message.to,
      subject: `Quiz link: ${message.lessonTitle}`,
      text: `Hi ${message.studentName},\n\nOpen your quiz here:\n${message.quizUrl}\n`,
    });
    sent += 1;
  }
  return { mode: "smtp", sent };
}
