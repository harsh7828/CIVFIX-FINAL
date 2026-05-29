const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT) || 587,
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

async function sendEmail(to, subject, html) {
  try {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      console.warn('Email not configured — skipping email notification');
      return false;
    }

    const mailTransporter = getTransporter();
    await mailTransporter.sendMail({
      from: `"CIVFIX Platform" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
    });
    return true;
  } catch (error) {
    console.error('Email send error:', error.message);
    return false;
  }
}

async function notifyComplaintCreated(complaint, user) {
  const subject = `CIVFIX: Your complaint ${complaint.complaintId} has been registered`;
  const html = `
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: #0D1B2A; padding: 24px; border-radius: 12px 12px 0 0;">
        <h1 style="color: #F28C2A; margin: 0; font-size: 24px;">CIVFIX</h1>
      </div>
      <div style="background: white; padding: 24px; border: 1px solid #E2E8F0; border-radius: 0 0 12px 12px;">
        <h2 style="color: #1E2530; margin-top: 0;">Complaint Registered Successfully</h2>
        <p>Hello ${user.name},</p>
        <p>Your complaint has been registered with ID: <strong style="font-family: monospace; color: #1F3A5F;">${complaint.complaintId}</strong></p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
          <tr><td style="padding: 8px; color: #718096;">Issue Type</td><td style="padding: 8px; font-weight: 500;">${complaint.issueType}</td></tr>
          <tr><td style="padding: 8px; color: #718096;">Severity</td><td style="padding: 8px; font-weight: 500;">${complaint.severity}/10</td></tr>
          <tr><td style="padding: 8px; color: #718096;">Location</td><td style="padding: 8px; font-weight: 500;">${complaint.location.address || complaint.location.ward}</td></tr>
        </table>
        <p>We will keep you updated on the progress of your complaint.</p>
        <p style="color: #718096; font-size: 12px; margin-top: 24px;">— CIVFIX Civic Accountability Platform</p>
      </div>
    </div>
  `;
  return sendEmail(user.email, subject, html);
}

async function notifyStatusChange(complaint, user, newStatus) {
  const statusLabels = {
    assigned: 'Assigned to Department',
    in_progress: 'Work In Progress',
    resolved_pending_verification: 'Resolved — Awaiting Your Verification',
    verified_resolved: 'Verified & Resolved',
    escalated: 'Escalated to Higher Authority',
    rejected: 'Rejected',
  };

  const subject = `CIVFIX: Complaint ${complaint.complaintId} — ${statusLabels[newStatus] || newStatus}`;
  const html = `
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: #0D1B2A; padding: 24px; border-radius: 12px 12px 0 0;">
        <h1 style="color: #F28C2A; margin: 0; font-size: 24px;">CIVFIX</h1>
      </div>
      <div style="background: white; padding: 24px; border: 1px solid #E2E8F0; border-radius: 0 0 12px 12px;">
        <h2 style="color: #1E2530; margin-top: 0;">Status Update</h2>
        <p>Hello ${user.name},</p>
        <p>Your complaint <strong style="font-family: monospace;">${complaint.complaintId}</strong> has been updated:</p>
        <div style="background: #F0F6FB; padding: 16px; border-radius: 8px; margin: 16px 0;">
          <p style="margin: 0; font-weight: 600; color: #1F3A5F;">${statusLabels[newStatus] || newStatus}</p>
        </div>
        ${complaint.resolutionNote ? `<p><strong>Note:</strong> ${complaint.resolutionNote}</p>` : ''}
        ${newStatus === 'resolved_pending_verification' ? '<p><strong>Action needed:</strong> Please verify the fix by uploading an after-photo on the CIVFIX platform.</p>' : ''}
        <p style="color: #718096; font-size: 12px; margin-top: 24px;">— CIVFIX Civic Accountability Platform</p>
      </div>
    </div>
  `;
  return sendEmail(user.email, subject, html);
}

function emitSocketNotification(io, event, data, room = null) {
  if (!io) return;
  if (room) {
    io.to(room).emit(event, data);
  } else {
    io.emit(event, data);
  }
}

module.exports = {
  sendEmail,
  notifyComplaintCreated,
  notifyStatusChange,
  emitSocketNotification,
};
