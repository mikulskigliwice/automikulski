/* Public POST address. The receiver is set only in the private Google project.
 * To switch back to local SMS/email drafts set enabled to false and rebuild. */
window.AUTO_MIKULSKI_FORM = Object.freeze({
  enabled: true,
  provider: 'googleAppsScript',
  endpoint: 'https://script.google.com/macros/s/AKfycbyQ7f_aBMbSDyc54hf280oy9vMZZe1Fnm5yMZ4CHMOfhRlgu8xfhTOarhqvUPdksL5T/exec',
  privacyNoticeApproved: true,
  privacyNoticeUrl: '/prywatnosc-wyceny/',
  previewPhotoUI: false
});
