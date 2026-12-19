import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCleanPublicUrl, isPrivateAdminLocation } from './adminRoute.ts';

test('isPrivateAdminLocation returns false for public landing page routes and normal anchors', () => {
  assert.equal(isPrivateAdminLocation({ pathname: '/', search: '', hash: '' }), false);
  assert.equal(isPrivateAdminLocation({ pathname: '/', search: '?utm_source=fb', hash: '#trang-chu' }), false);
  assert.equal(isPrivateAdminLocation({ pathname: '/', search: '?admin=0', hash: '' }), false);
  assert.equal(isPrivateAdminLocation({ pathname: '/', search: '?admin=false', hash: '' }), false);
  assert.equal(isPrivateAdminLocation({ pathname: '/', search: '?portal=customer', hash: '#goi-cuoc' }), false);
  assert.equal(isPrivateAdminLocation({ pathname: '/packages', search: '', hash: '' }), false);
  assert.equal(isPrivateAdminLocation({ pathname: '/administrator', search: '', hash: '' }), false);
});

test('isPrivateAdminLocation matches explicit private admin paths, hashes, and query params', () => {
  assert.equal(isPrivateAdminLocation({ pathname: '/admin', search: '', hash: '' }), true);
  assert.equal(isPrivateAdminLocation({ pathname: '/admin/', search: '', hash: '' }), true);
  assert.equal(isPrivateAdminLocation({ pathname: '/admin/login', search: '', hash: '' }), true);
  assert.equal(isPrivateAdminLocation({ pathname: '/quan-tri', search: '', hash: '' }), true);
  assert.equal(isPrivateAdminLocation({ pathname: '/vnpt/admin', search: '', hash: '' }), true);
  assert.equal(isPrivateAdminLocation({ pathname: '/ADMIN', search: '', hash: '' }), true);
  assert.equal(isPrivateAdminLocation({ pathname: '/', search: '', hash: '#quan-tri' }), true);
  assert.equal(isPrivateAdminLocation({ pathname: '/', search: '', hash: '#/quan-tri' }), true);
  assert.equal(isPrivateAdminLocation({ pathname: '/', search: '', hash: '#admin' }), true);
  assert.equal(isPrivateAdminLocation({ pathname: '/', search: '', hash: '#/admin/' }), true);
  assert.equal(isPrivateAdminLocation({ pathname: '/', search: '?admin=1', hash: '' }), true);
  assert.equal(isPrivateAdminLocation({ pathname: '/', search: '?admin=true', hash: '' }), true);
  assert.equal(isPrivateAdminLocation({ pathname: '/', search: '?admin', hash: '' }), true);
  assert.equal(isPrivateAdminLocation({ pathname: '/', search: '?portal=admin', hash: '' }), true);
  assert.equal(isPrivateAdminLocation({ pathname: '/', search: '?portal=quan-tri', hash: '' }), true);
  assert.equal(isPrivateAdminLocation({ pathname: '/', search: '?quan-tri=1', hash: '' }), true);
});

test('buildCleanPublicUrl strips admin path, hash, and query flags while keeping public params', () => {
  assert.equal(buildCleanPublicUrl({ pathname: '/admin', search: '', hash: '' }), '/');
  assert.equal(buildCleanPublicUrl({ pathname: '/quan-tri/sheets', search: '', hash: '' }), '/');
  assert.equal(buildCleanPublicUrl({ pathname: '/app/admin', search: '', hash: '' }), '/app');
  assert.equal(
    buildCleanPublicUrl({ pathname: '/', search: '?utm_source=zalo&admin=1', hash: '#admin' }),
    '/?utm_source=zalo',
  );
  assert.equal(
    buildCleanPublicUrl({ pathname: '/', search: '?portal=admin', hash: '#/quan-tri' }),
    '/',
  );
  assert.equal(
    buildCleanPublicUrl({ pathname: '/', search: '?utm_medium=cpc', hash: '#goi-cuoc' }),
    '/?utm_medium=cpc#goi-cuoc',
  );
});
