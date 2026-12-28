import { msg } from '@lingui/core/macro';
import { OrganisationMemberRole, TeamMemberRole } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import type { TClaimFlags } from '../types/subscription';
import {
  findActiveSettingsNav,
  findActiveSettingsNavItem,
  getAdminNavGroups,
  getSettingsMenu,
  getSettingsNavCrumbs,
  getSettingsNavGroups,
  type SettingsMenu,
  type SettingsNavGroup,
  type SettingsNavItem,
} from './settings-nav';

describe('findActiveSettingsNavItem', () => {
  const adminItems = getAdminNavGroups().flatMap((group) => group.items);

  it('matches sub-routes and extra paths of an item but not paths that only share its prefix', () => {
    expect(findActiveSettingsNavItem(adminItems, '/admin/users/42')?.key).toBe('users');
    expect(findActiveSettingsNavItem(adminItems, '/admin/teams/7')?.key).toBe('organisations');
    expect(findActiveSettingsNavItem(adminItems, '/admin/usersettings')).toBeNull();
  });
});

describe('getSettingsNavCrumbs', () => {
  const getCrumbMessages = (groups: SettingsNavGroup[], pathname: string) =>
    getSettingsNavCrumbs(findActiveSettingsNav(groups, pathname)).map((crumb) => crumb.message);

  it('prefixes sub-nav pages with their parent, which shares its first child path', () => {
    const { organisation } = getSettingsNavGroups({
      organisation: {
        url: 'acme',
        currentOrganisationRole: OrganisationMemberRole.ADMIN,
        organisationClaim: {
          flags: {},
        },
      },
      team: null,
      hasManageableBillingOrgs: false,
    });

    const groups = organisation ? [organisation] : [];

    expect(getCrumbMessages(groups, '/o/acme/settings/branding')).toEqual(['Preferences', 'Branding']);
    expect(getCrumbMessages(groups, '/o/acme/settings/document')).toEqual(['Preferences', 'General']);
    expect(getCrumbMessages(groups, '/o/acme/settings/members')).toEqual(['Members']);
  });

  it('uses the nearest parent when a list has several sub-nav sections', () => {
    const items: SettingsNavItem[] = [
      { key: 'first', path: '/first', label: msg`First`, isSubNavParent: true },
      { key: 'first-child', path: '/first', label: msg`First child`, isSubNav: true },
      { key: 'flat', path: '/flat', label: msg`Flat` },
      { key: 'second', path: '/second', label: msg`Second`, isSubNavParent: true },
      { key: 'second-child', path: '/second', label: msg`Second child`, isSubNav: true },
    ];

    expect(getCrumbMessages([{ scope: 'admin', items }], '/second')).toEqual(['Second', 'Second child']);
  });
});

describe('short settings menu', () => {
  const getKeys = (
    menu: SettingsMenu,
    flags: TClaimFlags,
    role: OrganisationMemberRole = OrganisationMemberRole.ADMIN,
  ) => {
    const { organisation, team } = getSettingsNavGroups({
      organisation: { url: 'acme', currentOrganisationRole: role, organisationClaim: { flags } },
      team: { url: 'acme-team', currentTeamRole: TeamMemberRole.ADMIN },
      hasManageableBillingOrgs: false,
      menu,
    });

    return {
      organisation: organisation?.items.map(({ key }) => key) ?? null,
      team: team?.items.map(({ key }) => key) ?? null,
    };
  };

  it('moves the pages of the only team which are not repeated to the organisation', () => {
    const withoutApi = getKeys('single-team', {});

    expect(withoutApi.team).toBeNull();
    expect(withoutApi.organisation).toContain('public-profile');
    expect(withoutApi.organisation).not.toContain('tokens');

    expect(getKeys('single-team', { allowApi: true }).organisation).toEqual(
      expect.arrayContaining(['public-profile', 'connections', 'tokens', 'webhooks']),
    );
  });

  it('keeps the team group with several teams, or for someone who only manages the team', () => {
    expect(getKeys('grouped', {}).team).not.toContain('tokens');
    expect(getKeys('grouped', { allowApi: true }).team).toContain('connections');
    expect(getKeys('grouped', {}).organisation).not.toContain('public-profile');

    const teamManager = getKeys('single-team', {}, OrganisationMemberRole.MEMBER);

    expect(teamManager.organisation).toBeNull();
    expect(teamManager.team).toContain('members');
  });

  it('lists every page in the full menu, whatever the plan', () => {
    expect(getKeys('full', {}).team).toEqual(expect.arrayContaining(['public-profile', 'tokens', 'webhooks']));
  });

  it('is only used with the plans, and not for an administrator or an organisation given the full menu', () => {
    const options = { flags: {}, teamCount: 1, isAdmin: false };

    expect(getSettingsMenu(options)).toBe('full');

    vi.stubEnv('NEXT_PUBLIC_PLANS_ENABLED', 'true');

    expect(getSettingsMenu(options)).toBe('single-team');
    expect(getSettingsMenu({ ...options, teamCount: 2 })).toBe('grouped');
    expect(getSettingsMenu({ ...options, isAdmin: true })).toBe('full');
    expect(getSettingsMenu({ ...options, flags: { fullSettingsMenu: true } })).toBe('full');

    vi.unstubAllEnvs();
  });
});
