const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

// Ensure a deterministic secret is present if running tests in a fresh environment
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'test_secret_key_for_careertrack_integration_tests';
}

const app = require('../server');
const User = require('../models/User');
const Job = require('../models/Job');
const Application = require('../models/Application');

let server;
let baseUrl;
let mongoServer;

const apiRequest = async (endpoint, { method = 'GET', token, body } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json();
  return { status: res.status, data };
};

// Shared state across ordered integration test steps
const state = {
  orgToken: null,
  orgId: null,
  org2Token: null,
  seekerToken: null,
  seekerId: null,
  jobId: null,
  applicationId: null,
};

const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

describe('CareerTrack Backend API Integration Tests', () => {
  before(async () => {
    const testUri = process.env.TEST_MONGODB_URI;

    if (testUri) {
      await mongoose.connect(testUri);
    } else {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      mongoServer = await MongoMemoryServer.create();
      await mongoose.connect(mongoServer.getUri());
    }

    // Ensure unique indexes (such as duplicate application prevention) are built
    await Promise.all([
      User.syncIndexes(),
      Job.syncIndexes(),
      Application.syncIndexes(),
    ]);

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('GET /api/health returns connected database status', async () => {
    const { status, data } = await apiRequest('/api/health');
    assert.equal(status, 200);
    assert.equal(data.success, true);
    assert.equal(data.database, 'connected');
  });

  it('registers an organisation and hashes password in MongoDB', async () => {
    const { status, data } = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Alice HR',
        email: 'alice@techcorp.com',
        password: 'Password123!',
        role: 'organisation',
        organisationName: 'TechCorp Solutions',
        industry: 'Software',
      },
    });

    assert.equal(status, 201);
    assert.equal(data.success, true);
    assert.ok(data.token);
    assert.equal(data.user.role, 'organisation');
    assert.equal(data.user.organisationName, 'TechCorp Solutions');
    assert.equal(data.user.password, undefined);

    state.orgToken = data.token;
    state.orgId = data.user._id;

    // Verify password is stored hashed, never in plain text
    const stored = await User.findById(state.orgId).select('+password');
    assert.notEqual(stored.password, 'Password123!');
    assert.ok(stored.password.startsWith('$2'));
  });

  it('registers a second organisation for cross-org access checks', async () => {
    const { status, data } = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Bob Recruiter',
        email: 'bob@othercorp.com',
        password: 'Password123!',
        role: 'organisation',
        organisationName: 'OtherCorp Inc',
        industry: 'Finance',
      },
    });

    assert.equal(status, 201);
    state.org2Token = data.token;
  });

  it('rejects duplicate email registration with 409', async () => {
    const { status, data } = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Duplicate User',
        email: 'alice@techcorp.com',
        password: 'Password123!',
        role: 'organisation',
        organisationName: 'DupCorp',
        industry: 'Software',
      },
    });

    assert.equal(status, 409);
    assert.equal(data.success, false);
  });

  it('registers a jobseeker with phone and skills', async () => {
    const { status, data } = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Ravi Kumar',
        email: 'ravi.dev@example.com',
        password: 'StrongPassword1!',
        role: 'jobseeker',
        phone: '+91 9876543210',
        skills: ['Node.js', 'Express', 'MongoDB', 'React'],
      },
    });

    assert.equal(status, 201);
    assert.equal(data.success, true);
    assert.ok(data.token);
    assert.equal(data.user.role, 'jobseeker');
    assert.equal(data.user.phone, '+91 9876543210');
    assert.deepEqual(data.user.skills, ['Node.js', 'Express', 'MongoDB', 'React']);
    assert.equal(data.user.password, undefined);

    state.seekerToken = data.token;
    state.seekerId = data.user._id;
  });

  it('rejects registration missing role-specific fields with 400', async () => {
    const { status, data } = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Incomplete Org',
        email: 'incomplete@org.com',
        password: 'Password123!',
        role: 'organisation',
      },
    });

    assert.equal(status, 400);
    assert.equal(data.success, false);
    assert.ok(Array.isArray(data.errors) && data.errors.length >= 2);
  });

  it('logs in organisation and jobseeker successfully', async () => {
    const orgLogin = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email: 'alice@techcorp.com', password: 'Password123!' },
    });
    assert.equal(orgLogin.status, 200);
    assert.ok(orgLogin.data.token);
    assert.equal(orgLogin.data.user.password, undefined);

    const seekerLogin = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email: 'ravi.dev@example.com', password: 'StrongPassword1!' },
    });
    assert.equal(seekerLogin.status, 200);
    assert.ok(seekerLogin.data.token);
    assert.equal(seekerLogin.data.user.password, undefined);
  });

  it('rejects invalid login with 401 and generic message', async () => {
    const wrongPass = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email: 'alice@techcorp.com', password: 'WrongPassword!' },
    });
    const unknownEmail = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email: 'nobody@example.com', password: 'Password123!' },
    });

    assert.equal(wrongPass.status, 401);
    assert.equal(unknownEmail.status, 401);
    assert.equal(wrongPass.data.message, unknownEmail.data.message);
  });

  it('GET /api/auth/me requires valid JWT', async () => {
    const missing = await apiRequest('/api/auth/me');
    assert.equal(missing.status, 401);

    const invalid = await apiRequest('/api/auth/me', { token: 'invalid.jwt.token' });
    assert.equal(invalid.status, 401);

    const valid = await apiRequest('/api/auth/me', { token: state.seekerToken });
    assert.equal(valid.status, 200);
    assert.equal(valid.data.user.email, 'ravi.dev@example.com');
  });

  it('allows organisation to create a job vacancy', async () => {
    const { status, data } = await apiRequest('/api/jobs', {
      method: 'POST',
      token: state.orgToken,
      body: {
        title: 'Backend Developer (Node.js)',
        companyName: 'TechCorp Solutions',
        description:
          'Build and maintain scalable REST APIs using Node.js, Express, and MongoDB.',
        requirements: [
          'Strong understanding of REST APIs',
          'Experience with MongoDB and Mongoose',
        ],
        skills: ['Node.js', 'Express', 'MongoDB', 'JWT'],
        location: 'Bengaluru, India',
        salary: '8-12 LPA',
        employmentType: 'Full-time',
        experience: '1-3 years',
        deadline: futureDate,
      },
    });

    assert.equal(status, 201);
    assert.equal(data.success, true);
    assert.equal(data.data.organisation, state.orgId);
    assert.equal(data.data.isActive, true);
    state.jobId = data.data._id;
  });

  it('rejects job creation with past deadline or invalid employmentType', async () => {
    const { status, data } = await apiRequest('/api/jobs', {
      method: 'POST',
      token: state.orgToken,
      body: {
        title: 'Invalid Job',
        companyName: 'TechCorp Solutions',
        description: 'This job has invalid fields to verify validation.',
        requirements: ['Requirement 1'],
        skills: ['Node.js'],
        location: 'Remote',
        salary: '5 LPA',
        employmentType: 'Freelance',
        experience: '0-1 years',
        deadline: pastDate,
      },
    });

    assert.equal(status, 400);
    assert.equal(data.success, false);
    assert.ok(data.errors.length >= 2);
  });

  it('enforces role-based and unauthenticated access controls', async () => {
    // Unauthenticated
    const noAuth = await apiRequest('/api/jobs');
    assert.equal(noAuth.status, 401);

    // Jobseeker blocked from organisation routes
    const seekerCreateJob = await apiRequest('/api/jobs', {
      method: 'POST',
      token: state.seekerToken,
      body: { title: 'Blocked' },
    });
    assert.equal(seekerCreateJob.status, 403);

    const seekerOrgJobs = await apiRequest('/api/jobs/organisation/me', {
      token: state.seekerToken,
    });
    assert.equal(seekerOrgJobs.status, 403);

    // Organisation blocked from jobseeker routes
    const orgBrowseJobs = await apiRequest('/api/jobs', {
      token: state.orgToken,
    });
    assert.equal(orgBrowseJobs.status, 403);

    const orgApply = await apiRequest(`/api/applications/${state.jobId}`, {
      method: 'POST',
      token: state.orgToken,
      body: {},
    });
    assert.equal(orgApply.status, 403);

    // Cross-organisation ownership protection
    const otherOrgUpdate = await apiRequest(`/api/jobs/${state.jobId}`, {
      method: 'PUT',
      token: state.org2Token,
      body: { title: 'Hijacked Title' },
    });
    assert.equal(otherOrgUpdate.status, 403);

    const otherOrgDelete = await apiRequest(`/api/jobs/${state.jobId}`, {
      method: 'DELETE',
      token: state.org2Token,
    });
    assert.equal(otherOrgDelete.status, 403);

    const otherOrgApplicants = await apiRequest(
      `/api/applications/job/${state.jobId}`,
      { token: state.org2Token }
    );
    assert.equal(otherOrgApplicants.status, 403);
  });

  it('allows jobseeker to search, filter, and view active job details', async () => {
    const searchTitle = await apiRequest('/api/jobs?search=Backend', {
      token: state.seekerToken,
    });
    assert.equal(searchTitle.status, 200);
    assert.equal(searchTitle.data.count, 1);

    const searchCompany = await apiRequest('/api/jobs?search=TechCorp', {
      token: state.seekerToken,
    });
    assert.equal(searchCompany.status, 200);
    assert.equal(searchCompany.data.count, 1);

    const filterMatch = await apiRequest(
      '/api/jobs?location=Bengaluru&employmentType=Full-time',
      { token: state.seekerToken }
    );
    assert.equal(filterMatch.status, 200);
    assert.equal(filterMatch.data.count, 1);

    const filterNoMatch = await apiRequest('/api/jobs?employmentType=Internship', {
      token: state.seekerToken,
    });
    assert.equal(filterNoMatch.status, 200);
    assert.equal(filterNoMatch.data.count, 0);

    const details = await apiRequest(`/api/jobs/${state.jobId}`, {
      token: state.seekerToken,
    });
    assert.equal(details.status, 200);
    assert.equal(details.data.data.title, 'Backend Developer (Node.js)');
    assert.equal(
      details.data.data.organisation.organisationName,
      'TechCorp Solutions'
    );
  });

  it('allows jobseeker to apply and prevents duplicate applications', async () => {
    const firstApply = await apiRequest(`/api/applications/${state.jobId}`, {
      method: 'POST',
      token: state.seekerToken,
      body: {
        resumeUrl: 'https://example.com/ravi-resume.pdf',
        coverLetter: 'Excited to contribute to TechCorp backend systems.',
      },
    });

    assert.equal(firstApply.status, 201);
    assert.equal(firstApply.data.data.status, 'Applied');
    state.applicationId = firstApply.data.data._id;

    // Duplicate application MUST be rejected with 409 Conflict
    const dupApply = await apiRequest(`/api/applications/${state.jobId}`, {
      method: 'POST',
      token: state.seekerToken,
      body: { coverLetter: 'Trying to apply again.' },
    });

    assert.equal(dupApply.status, 409);
    assert.equal(dupApply.data.success, false);
  });

  it('allows organisation to view applicant count and applicant details', async () => {
    const orgJobs = await apiRequest('/api/jobs/organisation/me', {
      token: state.orgToken,
    });
    assert.equal(orgJobs.status, 200);
    assert.equal(orgJobs.data.count, 1);
    assert.equal(orgJobs.data.data[0].applicantCount, 1);

    const jobApplicants = await apiRequest(
      `/api/applications/job/${state.jobId}`,
      { token: state.orgToken }
    );
    assert.equal(jobApplicants.status, 200);
    assert.equal(jobApplicants.data.count, 1);
    assert.equal(jobApplicants.data.data[0].jobseeker.email, 'ravi.dev@example.com');
    assert.equal(jobApplicants.data.data[0].jobseeker.password, undefined);

    const allOrgApplicants = await apiRequest(
      '/api/applications/organisation?status=Applied',
      { token: state.orgToken }
    );
    assert.equal(allOrgApplicants.status, 200);
    assert.equal(allOrgApplicants.data.count, 1);
  });

  it('updates application status and lets jobseeker track it', async () => {
    // Another organisation cannot update status
    const forbiddenUpdate = await apiRequest(
      `/api/applications/${state.applicationId}/status`,
      {
        method: 'PATCH',
        token: state.org2Token,
        body: { status: 'Rejected' },
      }
    );
    assert.equal(forbiddenUpdate.status, 403);

    // Invalid status rejected
    const badStatus = await apiRequest(
      `/api/applications/${state.applicationId}/status`,
      {
        method: 'PATCH',
        token: state.orgToken,
        body: { status: 'Pending' },
      }
    );
    assert.equal(badStatus.status, 400);

    // Valid transitions across required statuses
    for (const nextStatus of ['Shortlisted', 'Interview', 'Selected']) {
      const res = await apiRequest(
        `/api/applications/${state.applicationId}/status`,
        {
          method: 'PATCH',
          token: state.orgToken,
          body: { status: nextStatus },
        }
      );
      assert.equal(res.status, 200);
      assert.equal(res.data.data.status, nextStatus);
    }

    // Jobseeker tracks updated status
    const myApps = await apiRequest('/api/applications/me', {
      token: state.seekerToken,
    });
    assert.equal(myApps.status, 200);
    assert.equal(myApps.data.count, 1);
    assert.equal(myApps.data.data[0].status, 'Selected');

    const singleApp = await apiRequest(
      `/api/applications/me/${state.applicationId}`,
      { token: state.seekerToken }
    );
    assert.equal(singleApp.status, 200);
    assert.equal(singleApp.data.data.status, 'Selected');
  });

  it('allows organisation to update job and deactivate it', async () => {
    const updated = await apiRequest(`/api/jobs/${state.jobId}`, {
      method: 'PUT',
      token: state.orgToken,
      body: { salary: '10-14 LPA', isActive: false },
    });

    assert.equal(updated.status, 200);
    assert.equal(updated.data.data.salary, '10-14 LPA');
    assert.equal(updated.data.data.isActive, false);

    // Inactive job should no longer appear in active job listing
    const activeJobs = await apiRequest('/api/jobs', {
      token: state.seekerToken,
    });
    assert.equal(activeJobs.status, 200);
    assert.equal(activeJobs.data.count, 0);
  });

  it('allows organisation to delete job and cascades application cleanup', async () => {
    const deleted = await apiRequest(`/api/jobs/${state.jobId}`, {
      method: 'DELETE',
      token: state.orgToken,
    });
    assert.equal(deleted.status, 200);
    assert.equal(deleted.data.success, true);

    const remainingApps = await Application.countDocuments({ job: state.jobId });
    assert.equal(remainingApps, 0);
  });

  it('handles invalid ObjectId (400) and unknown routes (404)', async () => {
    const badId = await apiRequest('/api/jobs/not-a-valid-id', {
      token: state.seekerToken,
    });
    assert.equal(badId.status, 400);

    const notFound = await apiRequest('/api/does-not-exist');
    assert.equal(notFound.status, 404);
  });
});
