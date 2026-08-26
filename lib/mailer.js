import postmark from 'postmark'

const client = new postmark.ServerClient(process.env.POSTMARK_API_TOKEN)

// Thrown for delivery failures that are the recipient's fault (or Postmark's suppression
// list), never the app's -- callers can show `message` directly to the user instead of a
// generic "Internal server error".
export class EmailDeliveryError extends Error {}

export async function sendOtpEmail(email, code) {
  try {
    await client.sendEmail({
      From: process.env.POSTMARK_FROM_EMAIL,
      To: email,
      Subject: 'Your login code',
      TextBody: `Your one-time login code is ${code}. It expires in 10 minutes.`,
      MessageStream: 'outbound',
    })
  } catch (err) {
    if (err instanceof postmark.Errors.InactiveRecipientsError) {
      throw new EmailDeliveryError(
        `We couldn't send a code to ${email} -- this address is on our email provider's suppression list (a past bounce, spam complaint, or manual block). Ask an admin to clear it in Postmark before trying again.`,
      )
    }
    throw err
  }
}
