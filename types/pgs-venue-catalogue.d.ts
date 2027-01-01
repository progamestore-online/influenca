// Domain concepts from issue #53, not a wire format or a verified API contract.
// Their representations and field names must be established by the central contract.
export interface PgsVenueReference {
  readonly stableVenueId: unknown;
  readonly immutableRevision: unknown;
}

export interface PgsPublicVenue {
  readonly reference: PgsVenueReference;
  readonly approvedDisplayCredit: unknown;
  readonly validatedScenePreview: unknown;
  readonly validatedSceneGeometry: unknown;
}

export interface PgsVenueCatalogueResult {
  readonly items: readonly PgsPublicVenue[];
  readonly status: 'pending-platform-contract';
}

export const pgsVenueCatalogueConfig: Readonly<{
  enabled: false;
  blockedReason: 'pending-platform-contract';
}>;

export function getPgsVenueCatalogue(options?: {enabled?: boolean}): PgsVenueCatalogueResult;
