import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';

const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

const registerUser = async (name, email, phone = '') => {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'password123',
    phone,
  });
  return { token: res.body.token, user: res.body.user };
};

describe('Claims, Contact Sharing & Handover API', () => {
  it('submits claim, prevents duplicate claims, blocks unauthorized approvals, and enforces contact sharing consent', async () => {
    const finder = await registerUser('Finder A', 'findera@example.com', '+15551112222');
    const claimant = await registerUser('Owner B', 'ownerb@example.com', '+15553334444');
    const outsider = await registerUser('Outsider C', 'outsider@example.com');

    const foundRes = await request(app)
      .post('/api/items/found')
      .set('Authorization', `Bearer ${finder.token}`)
      .send({
        itemName: 'Silver Seiko Watch',
        category: 'Accessories',
        description: 'Found wristwatch on library second floor table',
        location: 'University Library',
        date: '2026-12-06T12:00:00.000Z',
        privateDetails: {
          identifyingCharacteristics: 'Serial suffix 9921 on backplate',
        },
      });

    const lostRes = await request(app)
      .post('/api/items/lost')
      .set('Authorization', `Bearer ${claimant.token}`)
      .send({
        itemName: 'Seiko Watch',
        category: 'Accessories',
        description: 'Lost silver wristwatch at library',
        location: 'University Library',
        date: '2026-12-06T10:00:00.000Z',
        privateDetails: {
          identifyingCharacteristics: 'Serial suffix 9921 and small clasp dent',
        },
      });

    const foundItemId = foundRes.body.item._id;
    const lostItemId = lostRes.body.item._id;

    // Finder cannot claim their own found item
    const selfLostRes = await request(app)
      .post('/api/items/lost')
      .set('Authorization', `Bearer ${finder.token}`)
      .send({
        itemName: 'Test Item',
        category: 'Other',
        description: 'Dummy lost item for validation check',
        location: 'Campus',
        date: '2026-12-06T10:00:00.000Z',
      });

    const selfClaimRes = await request(app)
      .post('/api/claims')
      .set('Authorization', `Bearer ${finder.token}`)
      .send({
        lostItemId: selfLostRes.body.item._id,
        foundItemId,
        ownershipDescription: 'Trying to claim my own found report should fail',
      });
    expect(selfClaimRes.status).toBe(400);

    // Valid claim submission by claimant with private Buffer evidence photo
    const claimRes = await request(app)
      .post('/api/claims')
      .set('Authorization', `Bearer ${claimant.token}`)
      .field('lostItemId', lostItemId)
      .field('foundItemId', foundItemId)
      .field(
        'ownershipDescription',
        'Watch backplate has serial suffix 9921 and clasp dent.'
      )
      .field('distinctiveInfo', 'Blue leather spare strap at home')
      .attach('additionalImages', VALID_PNG_BUFFER, {
        filename: 'proof.png',
        contentType: 'image/png',
      });
    expect(claimRes.status).toBe(201);
    expect(claimRes.body.claim.verificationStatus).toBe('PENDING');
    expect(claimRes.body.claim.contactSharing.sharedPhone).toBe('');
    expect(claimRes.body.claim.submittedEvidence.additionalImages).toHaveLength(1);
    expect(claimRes.body.claim.submittedEvidence.additionalImages[0].data).toBeUndefined();

    const evidenceImgUrl = claimRes.body.claim.submittedEvidence.additionalImages[0].url;
    const unauthEvidenceRes = await request(app).get(evidenceImgUrl);
    expect(unauthEvidenceRes.status).toBe(401);

    const outsiderEvidenceRes = await request(app)
      .get(evidenceImgUrl)
      .set('Authorization', `Bearer ${outsider.token}`);
    expect(outsiderEvidenceRes.status).toBe(403);

    const finderEvidenceRes = await request(app)
      .get(evidenceImgUrl)
      .set('Authorization', `Bearer ${finder.token}`);
    expect(finderEvidenceRes.status).toBe(200);
    expect(Buffer.compare(finderEvidenceRes.body, VALID_PNG_BUFFER)).toBe(0);

    const claimId = claimRes.body.claim._id;

    // Duplicate active claim must fail with 409
    const dupClaimRes = await request(app)
      .post('/api/claims')
      .set('Authorization', `Bearer ${claimant.token}`)
      .send({
        lostItemId,
        foundItemId,
        ownershipDescription: 'Submitting duplicate active claim should return 409 conflict.',
      });
    expect(dupClaimRes.status).toBe(409);

    // Outsider cannot view claim
    const outsiderViewRes = await request(app)
      .get(`/api/claims/${claimId}`)
      .set('Authorization', `Bearer ${outsider.token}`);
    expect(outsiderViewRes.status).toBe(403);

    // Claimant or outsider cannot approve claim (unauthorized claim approval)
    const claimantApproveRes = await request(app)
      .patch(`/api/claims/${claimId}/review`)
      .set('Authorization', `Bearer ${claimant.token}`)
      .send({ verificationStatus: 'APPROVED' });
    expect(claimantApproveRes.status).toBe(403);

    const outsiderApproveRes = await request(app)
      .patch(`/api/claims/${claimId}/review`)
      .set('Authorization', `Bearer ${outsider.token}`)
      .send({ verificationStatus: 'APPROVED' });
    expect(outsiderApproveRes.status).toBe(403);

    // Finder approves claim WITHOUT sharing contact initially
    const approveRes = await request(app)
      .patch(`/api/claims/${claimId}/review`)
      .set('Authorization', `Bearer ${finder.token}`)
      .send({
        verificationStatus: 'APPROVED',
        reviewRemarks: 'Serial suffix matched!',
        shareContact: false,
      });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.claim.verificationStatus).toBe('APPROVED');
    expect(approveRes.body.claim.contactSharing.finderConsented).toBe(false);
    expect(approveRes.body.claim.contactSharing.sharedPhone).toBe('');

    // Claimant still cannot see finder's phone without finder consent
    const claimantCheckBeforeConsent = await request(app)
      .get(`/api/claims/${claimId}`)
      .set('Authorization', `Bearer ${claimant.token}`);
    expect(claimantCheckBeforeConsent.body.claim.contactSharing.sharedPhone).toBe('');
    // Private details of found item remain hidden from claimant
    expect(claimantCheckBeforeConsent.body.claim.foundItemId.privateDetails).toBeUndefined();

    // Finder explicitly consents to share phone & safe public handover location
    const shareRes = await request(app)
      .patch(`/api/claims/${claimId}/share-contact`)
      .set('Authorization', `Bearer ${finder.token}`)
      .send({
        finderConsented: true,
        preferredHandoverLocation: 'Campus Security Reception Desk',
      });
    expect(shareRes.status).toBe(200);
    expect(shareRes.body.claim.contactSharing.finderConsented).toBe(true);
    expect(shareRes.body.claim.contactSharing.sharedPhone).toBe('+15551112222');

    // Claimant can now access shared contact details
    const claimantCheckAfterConsent = await request(app)
      .get(`/api/claims/${claimId}`)
      .set('Authorization', `Bearer ${claimant.token}`);
    expect(claimantCheckAfterConsent.body.claim.contactSharing.sharedPhone).toBe(
      '+15551112222'
    );
    expect(
      claimantCheckAfterConsent.body.claim.contactSharing.preferredHandoverLocation
    ).toBe('Campus Security Reception Desk');

    // Handover initiation and mutual confirmation
    const initHandoverRes = await request(app)
      .post('/api/handovers')
      .set('Authorization', `Bearer ${finder.token}`)
      .send({
        claimId,
        handoverLocation: 'Campus Security Reception Desk',
        notes: 'Meeting at 4 PM',
      });
    expect(initHandoverRes.status).toBe(201);
    expect(initHandoverRes.body.handover.status).toBe('INITIATED');

    const handoverId = initHandoverRes.body.handover._id;

    // Duplicate handover must fail with 409
    const dupHandoverRes = await request(app)
      .post('/api/handovers')
      .set('Authorization', `Bearer ${claimant.token}`)
      .send({ claimId });
    expect(dupHandoverRes.status).toBe(409);

    // Finder confirms first -> PARTIALLY_CONFIRMED, item NOT RECOVERED yet
    const finderConfirmRes = await request(app)
      .patch(`/api/handovers/${handoverId}/confirm`)
      .set('Authorization', `Bearer ${finder.token}`);
    expect(finderConfirmRes.status).toBe(200);
    expect(finderConfirmRes.body.handover.status).toBe('PARTIALLY_CONFIRMED');
    expect(finderConfirmRes.body.handover.finderConfirmed).toBe(true);
    expect(finderConfirmRes.body.handover.ownerConfirmed).toBe(false);

    const midFoundCheck = await request(app).get(`/api/items/${foundItemId}`);
    expect(midFoundCheck.body.item.status).toBe('CLAIMED');

    // Owner confirms second -> COMPLETED, both items become RECOVERED
    const ownerConfirmRes = await request(app)
      .patch(`/api/handovers/${handoverId}/confirm`)
      .set('Authorization', `Bearer ${claimant.token}`);
    expect(ownerConfirmRes.status).toBe(200);
    expect(ownerConfirmRes.body.handover.status).toBe('COMPLETED');
    expect(ownerConfirmRes.body.handover.finderConfirmed).toBe(true);
    expect(ownerConfirmRes.body.handover.ownerConfirmed).toBe(true);
    expect(ownerConfirmRes.body.handover.completedAt).toBeTruthy();

    const finalFoundCheck = await request(app).get(`/api/items/${foundItemId}`);
    const finalLostCheck = await request(app).get(`/api/items/${lostItemId}`);
    expect(finalFoundCheck.body.item.status).toBe('RECOVERED');
    expect(finalLostCheck.body.item.status).toBe('RECOVERED');
  });

  it('allows claimant to cancel pending claim and rejects handover for non-approved claims', async () => {
    const finder = await registerUser('Finder X', 'finderx@example.com');
    const claimant = await registerUser('Owner Y', 'ownery@example.com');

    const foundRes = await request(app)
      .post('/api/items/found')
      .set('Authorization', `Bearer ${finder.token}`)
      .send({
        itemName: 'Graphing Calculator',
        category: 'Electronics',
        description: 'Found TI-84 calculator in math hall',
        location: 'Math Building',
        date: '2026-12-07T09:00:00.000Z',
      });

    const lostRes = await request(app)
      .post('/api/items/lost')
      .set('Authorization', `Bearer ${claimant.token}`)
      .send({
        itemName: 'TI-84 Calculator',
        category: 'Electronics',
        description: 'Lost graphing calculator in math building',
        location: 'Math Building',
        date: '2026-12-07T08:00:00.000Z',
      });

    const claimRes = await request(app)
      .post('/api/claims')
      .set('Authorization', `Bearer ${claimant.token}`)
      .send({
        lostItemId: lostRes.body.item._id,
        foundItemId: foundRes.body.item._id,
        ownershipDescription: 'Has my name scratched lightly on the battery cover.',
      });

    const handoverEarly = await request(app)
      .post('/api/handovers')
      .set('Authorization', `Bearer ${finder.token}`)
      .send({ claimId: claimRes.body.claim._id });
    expect(handoverEarly.status).toBe(400);

    const cancelRes = await request(app)
      .patch(`/api/claims/${claimRes.body.claim._id}/cancel`)
      .set('Authorization', `Bearer ${claimant.token}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.claim.verificationStatus).toBe('CANCELLED');

    const foundAfterCancel = await request(app).get(
      `/api/items/${foundRes.body.item._id}`
    );
    expect(foundAfterCancel.body.item.status).toBe('ACTIVE');
  });
});
