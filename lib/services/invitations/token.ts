/** La dirección de una invitación. El código lo genera la base (`create_invitation`). */
export function inviteUrl(token: string): string {
  return `${window.location.origin}/invite/${token}`;
}
