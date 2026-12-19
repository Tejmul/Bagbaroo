export type Role = 'user' | 'vendor' | 'admin';

interface Base {
  profileId: string;
  sessionId: string;
}
export interface UserActor extends Base {
  role: 'user';
}
export interface VendorActor extends Base {
  role: 'vendor';
  vendorId: string;
}
export interface AdminActor extends Base {
  role: 'admin';
}

/** Who is calling. Built by the auth guard from the verified token and never from request input. */
export type Actor = UserActor | VendorActor | AdminActor;
