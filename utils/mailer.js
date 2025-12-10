export const sendOTPEmail = async (to, otp) => {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,   // admin email
      pass: process.env.EMAIL_PASS    // app password
    }
  });

  await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to,
    subject: "Your OTP for Assignment Review",
    text: `Your OTP is: ${otp}`
  });
};
