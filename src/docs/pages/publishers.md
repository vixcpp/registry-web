# Publishers and organizations

A publisher owns a namespace in package identities such as `publisher/package`. It controls publication and membership through the authenticated [Dashboard](/dashboard). A matching GitHub repository or username does not grant rights to an existing Registry publisher.

## Create or join a publisher

Sign in with GitHub, open **Publishers** in the Dashboard and choose **New publisher**. A personal publisher must match your current GitHub login. An organization publisher is managed by Registry members, not automatically synchronized with a GitHub organization. A successful creation makes you an owner. The form validates naming and uniqueness before the backend accepts it.

An owner can invite a GitHub user as a maintainer or member. The recipient signs in and accepts the invitation in the **Invitations** tab. The backend checks the target identity, expiration and existing membership. The current interface supports acceptance, not a separate recipient-side rejection operation. Membership can later be changed or removed by an owner; members can leave. The last owner cannot be demoted or removed.

## Roles

| Role | Publish | Create publication token | Manage members and roles | Edit publisher profile |
| --- | --- | --- | --- | --- |
| Owner | Yes | Yes | Yes | Yes |
| Maintainer | Yes | Yes | No | No |
| Member | No | No | No | No |

Only owners can invite members and edit the public description. A maintainer or member can inspect membership where authorized. A suspended account or publisher cannot publish even when a prior role allowed it. Backend authorization is authoritative; hiding a button is not access control.

The Dashboard also lists the publisher's packages, offers a public profile link and lets authorized users manage version lifecycle on package pages. If an action fails, confirm your current role and session before retrying. See [CI and tokens](/docs/ci), [publication](/docs/publish) and [HTTP API](/docs/api).
