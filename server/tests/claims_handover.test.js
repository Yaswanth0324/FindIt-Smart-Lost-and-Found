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
  it('Flow 1: submits claim (including without pre-existing lostItemId), auto-creates handover on approval, and enforces two-party confirmation', async () => {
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

    const foundItemId = foundRes.body.item._id;

    // Finder cannot claim their own found item
    const selfClaimRes = await request(app)
      .post('/api/claims')
      .set('Authorization', `Bearer ${finder.token}`)
      .send({
        foundItemId,
        ownershipDescription: 'Trying to claim my own found report should fail',
      });
    expect(selfClaimRes.status).toBe(400);

    // Person B submits "This is my item" directly without creating a separate lost report first
    const claimRes = await request(app)
      .post('/api/claims')
      .set('Authorization', `Bearer ${claimant.token}`)
      .field('foundItemId', foundItemId)
      .field('lostLocation', 'University Library 2nd Floor')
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

    const claimId = claimRes.body.claim._id;
    const lostItemId = claimRes.body.claim.lostItemId._id;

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

    // Claimant or outsider cannot approve claim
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

    // Finder approves claim WITHOUT sharing contact initially; Handover is auto-created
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
    expect(approveRes.body.claim.handover).toBeTruthy();
    expect(approveRes.body.claim.handover.status).toBe('INITIATED');

    const handoverId = approveRes.body.claim.handover._id;

    // Duplicate POST /api/handovers must fail with 409 since approval auto-created it
    const dupHandoverRes = await request(app)
      .post('/api/handovers')
      .set('Authorization', `Bearer ${claimant.token}`)
      .send({ claimId });
    expect(dupHandoverRes.status).toBe(409);

    // Claimant still cannot see finder's phone without finder consent
    const claimantCheckBeforeConsent = await request(app)
      .get(`/api/claims/${claimId}`)
      .set('Authorization', `Bearer ${claimant.token}`);
    expect(claimantCheckBeforeConsent.body.claim.contactSharing.sharedPhone).toBe('');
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

    // Finder confirms "Handover successful" -> PARTIALLY_CONFIRMED, item NOT RECOVERED yet
    const finderConfirmRes = await request(app)
      .patch(`/api/handovers/${handoverId}/confirm`)
      .set('Authorization', `Bearer ${finder.token}`);
    expect(finderConfirmRes.status).toBe(200);
    expect(finderConfirmRes.body.handover.status).toBe('PARTIALLY_CONFIRMED');
    expect(finderConfirmRes.body.handover.finderConfirmed).toBe(true);
    expect(finderConfirmRes.body.handover.ownerConfirmed).toBe(false);

    const midFoundCheck = await request(app).get(`/api/items/${foundItemId}`);
    expect(midFoundCheck.body.item.status).toBe('CLAIMED');

    // Owner confirms "Item received successfully" -> COMPLETED, both items become RECOVERED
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

  it('Flow 2: Person A reports LOST -> Person B marks "I found this" (immediately ready for handover, no approval step) -> Person A marks will collect -> Handover & Receipt -> RECOVERED', async () => {
    const owner = await registerUser('Rakesh Owner', 'rakesh@example.com', '+15550001111');
    const finder = await registerUser('Finder Helper', 'helper@example.com', '+15550002222');
    const outsider = await registerUser('Snooper', 'snooper@example.com');

    const lostRes = await request(app)
      .post('/api/items/lost')
      .set('Authorization', `Bearer ${owner.token}`)
      .field('itemName', 'Warm Blanket')
      .field('category', 'Clothing & Accessories')
      .field('description', 'Lost blue blanket in Bangalore bus station.')
      .field('location', 'Bangalore')
      .field('date', '2026-12-10T10:00:00.000Z')
      .field(
        'privateDetails',
        JSON.stringify({
          identifyingCharacteristics: 'Stitched initials R.K. on inner hem',
          ownershipInfo: 'Gifted in 2025',
        })
      );

    expect(lostRes.status).toBe(201);
    const lostItemId = lostRes.body.item._id;

    // Public view must keep privateDetails hidden
    const publicCheck = await request(app).get(`/api/items/${lostItemId}`);
    expect(publicCheck.body.item.privateDetails).toBeUndefined();

    // Person B marks "I found this", sharing details & contact with Person A; immediately ready for handover (APPROVED)
    const foundResp = await request(app)
      .post('/api/claims/found-response')
      .set('Authorization', `Bearer ${finder.token}`)
      .send({
        lostItemId,
        foundLocation: 'Bangalore Majestic Bus Stand',
        finderNote: 'Blue wool blanket folded on bench 3.',
        contactPhone: '+15550002222',
        preferredHandoverLocation: 'Majestic Security Desk',
      });

    expect(foundResp.status).toBe(201);
    const claim = foundResp.body.claim;
    expect(claim.initiatedBy).toBe('FINDER');
    expect(claim.verificationStatus).toBe('APPROVED');
    expect(claim.handover).toBeTruthy();
    expect(claim.handover.status).toBe('INITIATED');

    // Person A (owner) sees finder details, handover location, and handover right away in GET /api/claims/received
    const ownerReceived = await request(app)
      .get('/api/claims/received')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(ownerReceived.status).toBe(200);
    expect(ownerReceived.body.claims).toHaveLength(1);
    expect(ownerReceived.body.claims[0].contactSharing.sharedPhone).toBe('+15550002222');
    expect(ownerReceived.body.claims[0].handover).toBeTruthy();

    // Outsider cannot view the claim
    const outsiderRes = await request(app)
      .get(`/api/claims/${claim._id}`)
      .set('Authorization', `Bearer ${outsider.token}`);
    expect(outsiderRes.status).toBe(403);

    const handoverId = claim.handover._id;

    // Finder cannot call /will-collect; only the lost owner can mark "I will come and collect"
    const finderWillCollectAttempt = await request(app)
      .patch(`/api/handovers/${handoverId}/will-collect`)
      .set('Authorization', `Bearer ${finder.token}`);
    expect(finderWillCollectAttempt.status).toBe(403);

    const ownerWillCollect = await request(app)
      .patch(`/api/handovers/${handoverId}/will-collect`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(ownerWillCollect.status).toBe(200);
    expect(ownerWillCollect.body.handover.ownerWillCollect).toBe(true);

    // Person B (finder) clicks "Handover successful"
    const finderConfirm = await request(app)
      .patch(`/api/handovers/${handoverId}/confirm`)
      .set('Authorization', `Bearer ${finder.token}`);
    expect(finderConfirm.status).toBe(200);
    expect(finderConfirm.body.handover.status).toBe('PARTIALLY_CONFIRMED');

    // Not RECOVERED until Person A confirms "Item received successfully"
    const midLostItem = await request(app).get(`/api/items/${lostItemId}`);
    expect(midLostItem.body.item.status).toBe('CLAIM_PENDING');

    // Person A (owner) clicks "Item received successfully" -> COMPLETED / RECOVERED
    const ownerConfirm = await request(app)
      .patch(`/api/handovers/${handoverId}/confirm`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(ownerConfirm.status).toBe(200);
    expect(ownerConfirm.body.handover.status).toBe('COMPLETED');

    const finalLostItem = await request(app).get(`/api/items/${lostItemId}`);
    expect(finalLostItem.body.item.status).toBe('RECOVERED');
  });
});
