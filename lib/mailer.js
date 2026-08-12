import postmark from 'postmark'

const client = new postmark.ServerClient(process.env.POSTMARK_API_TOKEN)

export async function sendOtpEmail(email, code) {
  await client.sendEmail({
    From: process.env.POSTMARK_FROM_EMAIL,
    To: email,
    Subject: 'Your login code',
    TextBody: `Your one-time login code is ${code}. It expires in 10 minutes.`,
    MessageStream: 'outbound',
  })
}
