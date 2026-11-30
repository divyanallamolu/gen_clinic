/**
 * ============================================================================
 * Abraham's Dental and Aesthetic Clinic — Email Automation & Follow-Up Engine
 * Google Apps Script Web App (Phase 3)
 *
 * OWNER EMAIL: divyanallamolu896@gmail.com
 * PHONE / WHATSAPP: +91 9701942835
 * WHATSAPP LINK: https://wa.me/919701942835
 * CALL LINK: tel:+919701942835
 * ADDRESS: Church Rd, Perala (Opposite St. Mark's Lutheran Church), Chirala, Andhra Pradesh 523155
 * WORKING HOURS: Monday–Saturday, 9:00 AM–9:00 PM; closed Sunday
 *
 * SCRIPT PROPERTIES REQUIRED (Project Settings > Script Properties):
 * 1. APPS_SCRIPT_SHARED_SECRET
 *    A secure random secret string matching APPS_SCRIPT_SHARED_SECRET in Vercel.
 * 2. ADMIN_DASHBOARD_URL
 *    e.g. https://your-domain.vercel.app/admin
 * 3. SUPABASE_URL
 *    e.g. https://your-project-id.supabase.co
 * 4. SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)
 *    Your Supabase secret / service_role key for querying & updating records.
 *
 * HOW TO DEPLOY:
 * 1. Open https://script.google.com -> Click "New project".
 * 2. Name the project "Abrahams-Clinic-Email-Automation".
 * 3. Replace all contents of Code.gs with this file.
 * 4. Open Project Settings (gear icon) -> Scroll down to "Script Properties" -> Add the properties above.
 * 5. Click "Deploy" -> "New deployment":
 *    - Type: Web app
 *    - Description: Phase 3 Email Automation Webhook v2
 *    - Execute as: Me (divyanallamolu896@gmail.com)
 *    - Who has access: Anyone
 * 6. Click "Deploy" and authorize access (MailApp and UrlFetchApp).
 * 7. Copy the Web App URL (must end with /exec) -> Add to Vercel as APPS_SCRIPT_WEB_APP_URL.
 * 8. Add Time-driven Trigger for Daily Follow-Up:
 *    - Click "Triggers" (alarm clock icon on left sidebar) -> "Add Trigger".
 *    - Choose function: sendDailyFollowUpDigest
 *    - Event source: Time-driven
 *    - Type: Day timer (9:00 AM to 10:00 AM, runs ~9:30 AM IST)
 * ============================================================================
 */

var CLINIC_NAME = "Abraham's Dental and Aesthetic Clinic";
var CLINIC_ALIAS = "Saviour Prakash Danta Vaidyasala";
var CLINIC_OWNER_EMAIL = "divyanallamolu896@gmail.com";
var CLINIC_PHONE = "+91 9701942835";
var CLINIC_WA_LINK = "https://wa.me/919701942835";
var CLINIC_CALL_LINK = "tel:+919701942835";
var CLINIC_ADDRESS = "Church Rd, Perala (Opposite St. Mark's Lutheran Church), Chirala, Andhra Pradesh 523155";
var CLINIC_HOURS = "Monday–Saturday, 9:00 AM–9:00 PM; closed Sunday";

// ----------------------------------------------------------------------------
// 1. Webhook Entry Point: doPost(e)
// ----------------------------------------------------------------------------
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      console.error("[doPost] No postData or empty request body received.");
      return jsonResponse(false, "No request body received.", 400);
    }

    var payload;
    try {
      payload = JSON.parse(e.postData.contents);
    } catch (parseErr) {
      console.error("[doPost] Malformed JSON payload: " + parseErr.toString());
      return jsonResponse(false, "Malformed JSON payload.", 400);
    }

    // Validate shared secret strictly from the JSON body against Script Properties
    var expectedSecret = (PropertiesService.getScriptProperties().getProperty("APPS_SCRIPT_SHARED_SECRET") || "").trim();
    var incomingSecret = (payload && payload.sharedSecret ? String(payload.sharedSecret) : "").trim();

    if (!expectedSecret || incomingSecret !== expectedSecret) {
      console.error("[doPost] Unauthorized: Shared secret mismatch or missing.");
      return jsonResponse(false, "Unauthorized: Invalid shared secret.", 401);
    }

    // Submission type ("booking" | "contact_message" | "lead")
    var submissionType = payload.submissionType || "booking";
    var customerEmail = (payload.email || payload.customerEmail || "").trim();

    // 1. Send Business Notification to Clinic Owner
    var businessSent = sendBusinessNotification(payload);

    // 2. Send Customer Acknowledgement if customer email is provided
    var customerEmailSent = false;
    if (customerEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      customerEmailSent = sendCustomerAcknowledgement(payload);
    }

    console.log(
      "[doPost] Processed " +
        submissionType +
        " successfully. Owner notification sent: " +
        businessSent +
        ", Customer acknowledgement sent: " +
        customerEmailSent
    );

    return jsonResponse(true, "Emails dispatched.", 200, {
      customerEmailSent: customerEmailSent,
      businessEmailSent: businessSent,
      submissionType: submissionType,
    });
  } catch (error) {
    console.error("[doPost Error] " + error.toString());
    return jsonResponse(false, "Internal server error: " + error.toString(), 500, {
      customerEmailSent: false,
    });
  }
}

// ----------------------------------------------------------------------------
// 2. Business Notification Email
// ----------------------------------------------------------------------------
function sendBusinessNotification(payload) {
  var emailData = buildBusinessNotificationEmail(payload);

  MailApp.sendEmail({
    to: CLINIC_OWNER_EMAIL,
    subject: emailData.subject,
    htmlBody: emailData.htmlBody,
    name: CLINIC_NAME,
  });

  return true;
}

function buildBusinessNotificationEmail(payload) {
  var submissionType = payload.submissionType || "booking";
  var fullName = escapeHtml(payload.fullName || payload.customerName || "Visitor");
  var phone = escapeHtml(payload.phone || payload.customerPhone || "Not provided");
  var email = escapeHtml(payload.email || payload.customerEmail || "Not provided");
  var serviceNeeded = escapeHtml(payload.serviceNeeded || "General Enquiry");
  var preferredDate = escapeHtml(payload.preferredDate || "");
  var preferredTime = escapeHtml(payload.preferredTime || "");
  var message = escapeHtml(payload.message || payload.notes || "No additional notes provided.");
  var submittedAtIST = formatDateIST(payload.submittedAt || new Date().toISOString());

  var rawPhone = cleanDigits(payload.phone || payload.customerPhone || "919701942835");
  var patientWaLink = "https://wa.me/" + (rawPhone.length === 10 ? "91" + rawPhone : rawPhone);
  var patientCallLink = "tel:+" + (rawPhone.length === 10 ? "91" + rawPhone : rawPhone);

  var dashboardUrl =
    payload.adminDashboardUrl ||
    getScriptProperty("ADMIN_DASHBOARD_URL", "https://abrahamsdentalclinic.com/admin");

  var safeSubjectName = String(payload.fullName || payload.customerName || "Visitor")
    .replace(/[\r\n]/g, " ")
    .trim()
    .slice(0, 80);

  var typeLabel = "Appointment Booking Request";
  var subject = "New Booking Request — " + safeSubjectName;

  if (submissionType === "contact_message") {
    typeLabel = "Contact Message";
    subject = "New Contact Message — " + safeSubjectName;
  } else if (submissionType === "lead") {
    typeLabel = "New CRM Lead";
    subject = "New Lead — " + safeSubjectName;
  }

  var bookingSlotRow = "";
  if (submissionType === "booking" && (preferredDate || preferredTime)) {
    bookingSlotRow =
      '<tr><td style="padding: 10px 14px; color: #475569; font-weight: 600; width: 140px; border-bottom: 1px solid #e2e8f0;">Preferred Slot:</td>' +
      '<td style="padding: 10px 14px; color: #0f172a; font-weight: 700; border-bottom: 1px solid #e2e8f0;">' +
      preferredDate +
      (preferredTime ? " (" + preferredTime + ")" : "") +
      "</td></tr>";
  }

  var htmlBody =
    '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">' +
    '<title>' + escapeHtml(subject) + '</title></head>' +
    '<body style="font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 24px; color: #1e293b;">' +
    '<div style="max-width: 620px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 14px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">' +
      '<div style="background: linear-gradient(135deg, #0e7490 0%, #0369a1 100%); padding: 24px 28px; color: #ffffff;">' +
        '<div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; opacity: 0.85; font-weight: 700;">' + CLINIC_NAME + '</div>' +
        '<h1 style="margin: 6px 0 0 0; font-size: 20px; font-weight: 700; color: #ffffff; line-height: 1.3;">' + typeLabel + '</h1>' +
        '<div style="font-size: 13px; opacity: 0.9; margin-top: 4px;">Received on ' + submittedAtIST + ' (IST)</div>' +
      '</div>' +
      '<div style="padding: 24px 28px;">' +
        '<table style="width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 14px;">' +
          '<tr><td style="padding: 10px 14px; color: #475569; font-weight: 600; width: 140px; border-bottom: 1px solid #e2e8f0;">Customer Name:</td>' +
          '<td style="padding: 10px 14px; color: #0f172a; font-weight: 700; border-bottom: 1px solid #e2e8f0; font-size: 15px;">' + fullName + '</td></tr>' +
          '<tr><td style="padding: 10px 14px; color: #475569; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Phone Number:</td>' +
          '<td style="padding: 10px 14px; color: #0369a1; font-weight: 600; border-bottom: 1px solid #e2e8f0;"><a href="' + patientCallLink + '" style="color: #0369a1; text-decoration: none;">' + phone + '</a></td></tr>' +
          '<tr><td style="padding: 10px 14px; color: #475569; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Email:</td>' +
          '<td style="padding: 10px 14px; color: #0f172a; border-bottom: 1px solid #e2e8f0;">' + email + '</td></tr>' +
          '<tr><td style="padding: 10px 14px; color: #475569; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Service Requested:</td>' +
          '<td style="padding: 10px 14px; color: #0f172a; border-bottom: 1px solid #e2e8f0;"><span style="display: inline-block; background-color: #ecfeff; color: #0e7490; font-weight: 600; padding: 3px 10px; border-radius: 9999px; font-size: 13px; border: 1px solid #a5f3fc;">' + serviceNeeded + '</span></td></tr>' +
          bookingSlotRow +
          '<tr><td style="padding: 10px 14px; color: #475569; font-weight: 600; vertical-align: top; border-bottom: 1px solid #e2e8f0;">Patient Notes:</td>' +
          '<td style="padding: 10px 14px; color: #334155; line-height: 1.5; border-bottom: 1px solid #e2e8f0; white-space: pre-wrap;">' + message + '</td></tr>' +
        '</table>' +
        '<div style="margin: 20px 0 24px 0; text-align: center;">' +
          '<a href="' + patientWaLink + '" target="_blank" style="display: inline-block; background-color: #25D366; color: #ffffff; text-decoration: none; padding: 10px 18px; font-size: 14px; font-weight: 600; border-radius: 8px; margin: 4px 6px;">💬 WhatsApp Patient</a>' +
          '<a href="' + patientCallLink + '" style="display: inline-block; background-color: #0284c7; color: #ffffff; text-decoration: none; padding: 10px 18px; font-size: 14px; font-weight: 600; border-radius: 8px; margin: 4px 6px;">📞 Call Patient</a>' +
          '<a href="' + dashboardUrl + '" target="_blank" style="display: inline-block; background-color: #0f172a; color: #ffffff; text-decoration: none; padding: 10px 18px; font-size: 14px; font-weight: 600; border-radius: 8px; margin: 4px 6px;">📋 Open Admin Dashboard</a>' +
        '</div>' +
      '</div>' +
      '<div style="background-color: #f8fafc; padding: 16px 28px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #64748b;">' +
        'Automated notification from ' + CLINIC_NAME + '.<br>' +
        CLINIC_ADDRESS +
      '</div>' +
    '</div>' +
    '</body></html>';

  return {
    subject: subject,
    htmlBody: htmlBody,
  };
}

// ----------------------------------------------------------------------------
// 3. Customer Acknowledgement Email
// ----------------------------------------------------------------------------
function sendCustomerAcknowledgement(payload) {
  var customerEmail = (payload.email || payload.customerEmail || "").trim();
  if (!customerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    return false;
  }

  try {
    var emailData = buildCustomerAcknowledgementEmail(payload);

    MailApp.sendEmail({
      to: customerEmail,
      subject: emailData.subject,
      htmlBody: emailData.htmlBody,
      name: CLINIC_NAME,
    });

    return true;
  } catch (err) {
    console.error("[sendCustomerAcknowledgement Error] " + err.toString());
    return false;
  }
}

function buildCustomerAcknowledgementEmail(payload) {
  var submissionType = payload.submissionType || "booking";
  var fullName = escapeHtml(payload.fullName || payload.customerName || "Valued Patient");
  var serviceNeeded = escapeHtml(payload.serviceNeeded || "Dental Care");
  var preferredDate = escapeHtml(payload.preferredDate || "");
  var preferredTime = escapeHtml(payload.preferredTime || "");
  var isBooking = submissionType === "booking";

  var subject = isBooking
    ? "Appointment Request Received — Abraham’s Dental and Aesthetic Clinic"
    : "We Received Your Message — Abraham’s Dental and Aesthetic Clinic";

  var leadParagraph = isBooking
    ? "Thank you for requesting an appointment at <strong>" + CLINIC_NAME + "</strong>. We have received your request for <strong>" + serviceNeeded + "</strong>."
    : "Thank you for reaching out to <strong>" + CLINIC_NAME + "</strong>. We have received your message regarding <strong>" + serviceNeeded + "</strong>.";

  var nextStepText = isBooking
    ? "Our clinic team will contact you shortly via phone or WhatsApp to confirm your appointment time and provide preparation details."
    : "Our clinic team is reviewing your message and will reach out shortly to assist you.";

  var bookingDetailsBlock = "";
  if (isBooking) {
    var slotInfo = "";
    if (preferredDate || preferredTime) {
      slotInfo = '<div style="margin-top: 6px;">Requested Preferred Slot: <strong>' +
        preferredDate + (preferredTime ? " (" + preferredTime + ")" : "") + '</strong></div>';
    }

    bookingDetailsBlock =
      '<div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 14px 18px; border-radius: 6px; margin: 18px 0; font-size: 13px; color: #92400e; line-height: 1.5;">' +
      '<strong>Important Note:</strong> This email confirms receipt of your appointment request. <em>Your appointment is not yet confirmed.</em> Our front desk will contact you to verify the doctor’s schedule and finalize your slot.' +
      slotInfo +
      '</div>';
  }

  var waClinicLink = CLINIC_WA_LINK + "?text=" + encodeURIComponent("Hello Abraham’s Dental Clinic, I submitted a request on your website.");

  var htmlBody =
    '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">' +
    '<title>' + escapeHtml(subject) + '</title></head>' +
    '<body style="font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #334155;">' +
    '<div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 14px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">' +
      '<div style="background: linear-gradient(135deg, #0e7490 0%, #0891b2 100%); padding: 26px 30px; color: #ffffff; text-align: center;">' +
        '<div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; opacity: 0.9; font-weight: 700;">' + CLINIC_NAME + '</div>' +
        '<div style="font-size: 12px; opacity: 0.8; margin-top: 2px;">' + CLINIC_ALIAS + '</div>' +
        '<h1 style="margin: 12px 0 0 0; font-size: 20px; font-weight: 700; color: #ffffff;">' +
        (isBooking ? "Appointment Request Received" : "We Received Your Message") +
        '</h1>' +
      '</div>' +
      '<div style="padding: 26px 30px;">' +
        '<p style="font-size: 15px; margin-top: 0; line-height: 1.6; color: #1e293b;">Dear <strong>' + fullName + '</strong>,</p>' +
        '<p style="font-size: 14px; line-height: 1.6; color: #334155;">' + leadParagraph + '</p>' +
        '<p style="font-size: 14px; line-height: 1.6; color: #334155;">' + nextStepText + '</p>' +
        bookingDetailsBlock +
        '<div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 18px 20px; margin: 22px 0; font-size: 13px; line-height: 1.6;">' +
          '<div style="font-weight: 700; color: #0e7490; font-size: 14px; margin-bottom: 8px;">Clinic Contact Details</div>' +
          '<div>📍 <strong>Address:</strong> ' + CLINIC_ADDRESS + '</div>' +
          '<div>⏰ <strong>Working Hours:</strong> ' + CLINIC_HOURS + '</div>' +
          '<div>📞 <strong>Phone / WhatsApp:</strong> ' + CLINIC_PHONE + '</div>' +
        '</div>' +
        '<div style="margin: 22px 0 10px 0; text-align: center;">' +
          '<a href="' + waClinicLink + '" target="_blank" style="display: inline-block; background-color: #25D366; color: #ffffff; text-decoration: none; padding: 11px 22px; font-size: 14px; font-weight: 600; border-radius: 8px; margin: 4px 6px;">💬 Chat on WhatsApp</a>' +
          '<a href="' + CLINIC_CALL_LINK + '" style="display: inline-block; background-color: #0e7490; color: #ffffff; text-decoration: none; padding: 11px 22px; font-size: 14px; font-weight: 600; border-radius: 8px; margin: 4px 6px;">📞 Call Clinic</a>' +
        '</div>' +
      '</div>' +
      '<div style="background-color: #f1f5f9; padding: 16px 30px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #64748b; line-height: 1.5;">' +
        'For urgent dental emergencies, please call our direct helpline at ' + CLINIC_PHONE + '.<br>' +
        '© ' + new Date().getFullYear() + ' ' + CLINIC_NAME + '. All rights reserved.' +
      '</div>' +
    '</div>' +
    '</body></html>';

  return {
    subject: subject,
    htmlBody: htmlBody,
  };
}

// ----------------------------------------------------------------------------
// 4. Daily Follow-Up Digest Engine
// ----------------------------------------------------------------------------
function sendDailyFollowUpDigest() {
  var dashboardUrl = getScriptProperty("ADMIN_DASHBOARD_URL", "https://abrahamsdentalclinic.com/admin");

  try {
    var records = getRecordsNeedingFollowUp();

    var totalCount =
      records.leads.length +
      records.bookings.length +
      records.messages.length;

    var subject = "Daily Follow-Up Reminder — " + CLINIC_NAME;

    if (totalCount === 0) {
      MailApp.sendEmail({
        to: CLINIC_OWNER_EMAIL,
        subject: subject + " — No pending items",
        body: "No follow-ups pending today.",
        name: CLINIC_NAME,
      });
      console.log("[sendDailyFollowUpDigest] No records needing follow-up.");
      return;
    }

    var htmlSections = [];

    // Bookings section (> 24 hours old, status = pending, follow_up_sent_at is null)
    if (records.bookings.length > 0) {
      htmlSections.push(
        renderDigestSection(
          "Pending Bookings (> 24 hours old)",
          records.bookings,
          "booking"
        )
      );
    }

    // Leads section (> 24 hours old, status = booked or new, follow_up_sent_at is null)
    if (records.leads.length > 0) {
      htmlSections.push(
        renderDigestSection(
          "Uncontacted Leads (> 24 hours old)",
          records.leads,
          "lead"
        )
      );
    }

    // Contact messages section (> 24 hours old, status = new, follow_up_sent_at is null)
    if (records.messages.length > 0) {
      htmlSections.push(
        renderDigestSection(
          "New Contact Messages (> 24 hours old)",
          records.messages,
          "contact_message"
        )
      );
    }

    var digestHtml =
      '<!DOCTYPE html><html><head><meta charset="utf-8"></head>' +
      '<body style="font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', Roboto, sans-serif; background-color: #f8fafc; margin: 0; padding: 20px; color: #1e293b;">' +
      '<div style="max-width: 700px; margin: 0 auto; background: #ffffff; border-radius: 10px; overflow: hidden; border: 1px solid #e2e8f0;">' +
        '<div style="background: #0f172a; padding: 20px 24px; color: #ffffff;">' +
          '<div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; opacity: 0.8; font-weight: 700;">' + CLINIC_NAME + '</div>' +
          '<h2 style="margin: 4px 0 0 0; font-size: 18px; color: #ffffff;">Daily Follow-Up Reminder Digest</h2>' +
          '<div style="font-size: 13px; opacity: 0.9; margin-top: 4px;">Found <strong>' + totalCount + '</strong> patient enquiries older than 24 hours needing attention.</div>' +
        '</div>' +
        '<div style="padding: 24px;">' +
          htmlSections.join('<hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;">') +
          '<div style="margin-top: 28px; text-align: center;">' +
            '<a href="' + dashboardUrl + '" target="_blank" style="display: inline-block; background-color: #0e7490; color: #ffffff; text-decoration: none; padding: 12px 24px; font-weight: bold; border-radius: 8px;">Open Clinic Admin Dashboard</a>' +
          '</div>' +
        '</div>' +
        '<div style="background: #f1f5f9; padding: 12px 24px; text-align: center; font-size: 12px; color: #64748b;">' +
          'Generated automatically at 9:30 AM IST. All included records have had follow_up_sent_at updated.' +
        '</div>' +
      '</div>' +
      '</body></html>';

    MailApp.sendEmail({
      to: CLINIC_OWNER_EMAIL,
      subject: subject + " (" + totalCount + " Pending)",
      htmlBody: digestHtml,
      name: CLINIC_NAME,
    });

    // Mark follow_up_sent_at on all included records to prevent duplicate notifications
    records.bookings.forEach(function(item) {
      markFollowUpSent("bookings", item.id);
    });
    records.leads.forEach(function(item) {
      markFollowUpSent("leads", item.id);
    });
    records.messages.forEach(function(item) {
      markFollowUpSent("contact_messages", item.id);
    });

    console.log("[sendDailyFollowUpDigest] Successfully sent digest for " + totalCount + " records.");
  } catch (err) {
    console.error("[sendDailyFollowUpDigest Error] " + err.toString());
  }
}

function renderDigestSection(title, items, type) {
  var html = '<h3 style="font-size: 15px; color: #0e7490; margin: 0 0 12px 0;">' + title + ' (' + items.length + ')</h3>';
  html += '<table style="width: 100%; border-collapse: collapse; font-size: 13px;">';
  html += '<tr style="background: #f8fafc; color: #475569; text-align: left;">' +
    '<th style="padding: 8px 10px; border-bottom: 1px solid #cbd5e1;">Customer</th>' +
    '<th style="padding: 8px 10px; border-bottom: 1px solid #cbd5e1;">Phone</th>' +
    '<th style="padding: 8px 10px; border-bottom: 1px solid #cbd5e1;">Service / Subject</th>' +
    '<th style="padding: 8px 10px; border-bottom: 1px solid #cbd5e1;">Age</th>' +
    '<th style="padding: 8px 10px; border-bottom: 1px solid #cbd5e1;">Actions</th>' +
    '</tr>';

  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    var rawPhone = cleanDigits(item.phone || "919701942835");
    var waUrl = "https://wa.me/" + (rawPhone.length === 10 ? "91" + rawPhone : rawPhone);
    var callUrl = "tel:+" + (rawPhone.length === 10 ? "91" + rawPhone : rawPhone);
    var service = item.service_needed || item.subject || "General Enquiry";
    var age = formatRelativeAge(item.created_at);

    html += '<tr style="border-bottom: 1px solid #f1f5f9;">' +
      '<td style="padding: 10px; font-weight: 600; color: #0f172a;">' + escapeHtml(item.full_name || "Unknown") + '</td>' +
      '<td style="padding: 10px;"><a href="' + callUrl + '" style="color: #0284c7; text-decoration: none;">' + escapeHtml(item.phone || "-") + '</a></td>' +
      '<td style="padding: 10px; color: #334155;">' + escapeHtml(service) + '</td>' +
      '<td style="padding: 10px; color: #64748b;">' + age + '</td>' +
      '<td style="padding: 10px; white-space: nowrap;">' +
        '<a href="' + waUrl + '" target="_blank" style="color: #16a34a; font-weight: 600; text-decoration: none; margin-right: 8px;">WhatsApp</a> ' +
        '<a href="' + callUrl + '" style="color: #0284c7; font-weight: 600; text-decoration: none;">Call</a>' +
      '</td>' +
      '</tr>';
  }

  html += '</table>';
  return html;
}

// ----------------------------------------------------------------------------
// 5. Supabase REST API Query & Update Helpers
// ----------------------------------------------------------------------------
function getRecordsNeedingFollowUp() {
  var supabaseUrl = getScriptProperty("SUPABASE_URL", "");
  var supabaseKey =
    getScriptProperty("SUPABASE_SECRET_KEY", "") ||
    getScriptProperty("SUPABASE_SERVICE_ROLE_KEY", "");

  if (!supabaseUrl || !supabaseKey) {
    console.error("[getRecordsNeedingFollowUp] Supabase URL or Secret Key not configured in Script Properties.");
    return { leads: [], bookings: [], messages: [] };
  }

  // Records older than 24 hours
  var cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  var headers = {
    apikey: supabaseKey,
    Authorization: "Bearer " + supabaseKey,
    "Content-Type": "application/json",
  };

  var base = supabaseUrl.replace(/\/+$/, "");

  // 1. Leads: status=in.(new,booked) & created_at=lt.cutoff & follow_up_sent_at=is.null
  var leadsUrl =
    base +
    "/rest/v1/leads?select=id,full_name,phone,email,service_needed,created_at" +
    "&status=in.(new,booked)" +
    "&created_at=lt." + encodeURIComponent(cutoff) +
    "&follow_up_sent_at=is.null" +
    "&order=created_at.desc&limit=50";

  // 2. Bookings: status=eq.pending & created_at=lt.cutoff & follow_up_sent_at=is.null
  var bookingsUrl =
    base +
    "/rest/v1/bookings?select=id,full_name,phone,email,service_needed,preferred_date,preferred_time,created_at" +
    "&status=eq.pending" +
    "&created_at=lt." + encodeURIComponent(cutoff) +
    "&follow_up_sent_at=is.null" +
    "&order=created_at.desc&limit=50";

  // 3. Contact Messages: status=eq.new & created_at=lt.cutoff & follow_up_sent_at=is.null
  var messagesUrl =
    base +
    "/rest/v1/contact_messages?select=id,full_name,phone,email,subject,message,created_at" +
    "&status=eq.new" +
    "&created_at=lt." + encodeURIComponent(cutoff) +
    "&follow_up_sent_at=is.null" +
    "&order=created_at.desc&limit=50";

  var leads = fetchSupabaseRest(leadsUrl, headers);
  var bookings = fetchSupabaseRest(bookingsUrl, headers);
  var messages = fetchSupabaseRest(messagesUrl, headers);

  return {
    leads: leads || [],
    bookings: bookings || [],
    messages: messages || [],
  };
}

function fetchSupabaseRest(url, headers) {
  try {
    var response = UrlFetchApp.fetch(url, {
      method: "get",
      headers: headers,
      muteHttpExceptions: true,
    });

    var code = response.getResponseCode();
    if (code >= 200 && code < 300) {
      return JSON.parse(response.getContentText());
    } else {
      console.error("[fetchSupabaseRest Error] HTTP " + code + ": " + response.getContentText());
      return [];
    }
  } catch (e) {
    console.error("[fetchSupabaseRest Exception] " + e.toString());
    return [];
  }
}

function markFollowUpSent(table, recordId) {
  var supabaseUrl = getScriptProperty("SUPABASE_URL", "");
  var supabaseKey =
    getScriptProperty("SUPABASE_SECRET_KEY", "") ||
    getScriptProperty("SUPABASE_SERVICE_ROLE_KEY", "");

  if (!supabaseUrl || !supabaseKey || !recordId || !table) {
    return;
  }

  var patchUrl =
    supabaseUrl.replace(/\/+$/, "") +
    "/rest/v1/" +
    table +
    "?id=eq." +
    encodeURIComponent(recordId);

  var payload = JSON.stringify({
    follow_up_sent_at: new Date().toISOString(),
  });

  try {
    UrlFetchApp.fetch(patchUrl, {
      method: "patch",
      headers: {
        apikey: supabaseKey,
        Authorization: "Bearer " + supabaseKey,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      payload: payload,
      muteHttpExceptions: true,
    });
  } catch (err) {
    console.error("[markFollowUpSent Error] " + table + " " + recordId + ": " + err.toString());
  }
}

// ----------------------------------------------------------------------------
// 6. Helper & Sanitization Utilities
// ----------------------------------------------------------------------------
function getScriptProperty(key, fallback) {
  var val = PropertiesService.getScriptProperties().getProperty(key);
  return val ? val.trim() : fallback;
}

function jsonResponse(success, message, statusCode, extra) {
  var output = {
    success: success,
    customerEmailSent: extra && typeof extra.customerEmailSent === "boolean" ? extra.customerEmailSent : false,
    message: message,
  };
  if (extra) {
    for (var k in extra) {
      if (extra.hasOwnProperty(k) && !output.hasOwnProperty(k)) {
        output[k] = extra[k];
      }
    }
  }

  return ContentService.createTextOutput(JSON.stringify(output)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function escapeHtml(text) {
  if (text === null || text === undefined) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanDigits(val) {
  if (!val) return "";
  return String(val).replace(/[^\d]/g, "");
}

function formatDateIST(dateOrIso) {
  try {
    var d = new Date(dateOrIso);
    if (isNaN(d.getTime())) return String(dateOrIso);
    return Utilities.formatDate(d, "Asia/Kolkata", "dd MMM yyyy, hh:mm a");
  } catch (e) {
    return String(dateOrIso);
  }
}

function formatRelativeAge(dateOrIso) {
  try {
    var d = new Date(dateOrIso);
    var now = new Date();
    var diffMs = now.getTime() - d.getTime();
    var hours = Math.floor(diffMs / (1000 * 60 * 60));
    if (hours < 24) return hours + " hrs ago";
    var days = Math.floor(hours / 24);
    var remainingHours = hours % 24;
    return days + "d " + remainingHours + "h ago";
  } catch (e) {
    return "Recent";
  }
}
