// config/email.js
const nodemailer = require('nodemailer');
const config = require('./config');
const logger = require('../utils/logger');
const ApiError = require('../utils/ApiError');

class EmailService {
  constructor() {
    this.from = `"${config.email.fromName}" <${config.email.from}>`;
    
    if (config.email.service === 'smtp') {
      this.transporter = nodemailer.createTransport({
        host: config.email.smtp.host,
        port: config.email.smtp.port,
        secure: config.email.smtp.secure,
        auth: {
          user: config.email.smtp.auth.user,
          pass: config.email.smtp.auth.pass
        }
      });
      
      // Verify SMTP connection
      this.transporter.verify()
        .then(() => logger.info('✅ SMTP server connection verified'))
        .catch(error => logger.error('❌ SMTP connection error:', error));
        
    } else if (config.email.service === 'sendgrid') {
      if (!config.email.sendgrid.apiKey) {
        throw new Error('SendGrid API key is required when using SendGrid service');
      }
      const sgMail = require('@sendgrid/mail');
      sgMail.setApiKey(config.email.sendgrid.apiKey);
      this.sgMail = sgMail;
      logger.info('✅ SendGrid email service initialized');
    } else {
      logger.warn('⚠️ No email service configured. Emails will be logged to console only.');
    }
  }

  async sendEmail(options) {
    if (!options || !options.to || !options.subject || !options.text) {
      throw new ApiError(400, 'Missing required email fields');
    }

    const mailOptions = {
      from: this.from,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html
    };

    try {
      let result;
      // In development, log the email instead of sending
      if (config.isDevelopment && !process.env.FORCE_EMAIL_SEND) {
        logger.info('📧 Email would be sent in production:');
        logger.info(JSON.stringify({
          from: mailOptions.from,
          to: mailOptions.to,
          subject: mailOptions.subject,
          text: mailOptions.text?.substring(0, 100) + '...',
          html: mailOptions.html ? '[HTML content]' : undefined
        }, null, 2));
        return { message: 'Email logged (not sent in development)' };
      }

      try {
        if (config.email.service === 'smtp') {
          const info = await this.transporter.sendMail(mailOptions);
          logger.info(`📧 Email sent to ${options.to} (Message ID: ${info.messageId})`);
          return info;
        } 
        if (config.email.service === 'sendgrid' && this.sgMail) {
          const [response] = await this.sgMail.send({
            from: this.from,
            to: options.to,
            subject: options.subject,
            text: options.text,
            html: options.html
          });
          logger.info(`📧 Email sent via SendGrid to ${options.to} (Status: ${response.statusCode})`);
          return response;
        }
        throw new Error('No email service configured');
      } catch (error) {
        logger.error('❌ Email sending failed:', error);
        throw new ApiError(500, 'Failed to send email');
      }
    } catch (error) {
      logger.error('❌ Email sending failed:', error);
      throw new ApiError(500, 'Failed to send email');
    }
  }

  async sendWelcomeEmail(to, name) {
    return this.sendEmail({
      to,
      subject: 'Welcome to Student Advisor',
      text: `Welcome ${name}! Thank you for registering with Student Advisor.`,
      html: `
        <div>
          <h2>Welcome to Student Advisor, ${name}!</h2>
          <p>Thank you for registering with us. We're excited to have you on board.</p>
          <p>Start exploring your academic journey with us today!</p>
        </div>
      `
    });
  }

  async sendVerificationEmail(to, name, token) {
    const verifyUrl = `${config.appUrl}/verify-email?token=${token}`;
    
    return this.sendEmail({
      to,
      subject: 'Verify Your Email Address',
      text: `Hello ${name}, please verify your email address by clicking the following link: ${verifyUrl}`,
      html: `
        <div>
          <h2>Verify Your Email Address</h2>
          <p>Hello ${name},</p>
          <p>Thank you for signing up! Please verify your email address by clicking the button below:</p>
          <a href="${verifyUrl}" style="display: inline-block; padding: 10px 20px; background: #4CAF50; color: white; text-decoration: none;">Verify Email</a>
          <p>Or copy and paste this link in your browser: ${verifyUrl}</p>
          <p>This link will expire in 24 hours.</p>
        </div>
      `
    });
  }
}

module.exports = new EmailService();