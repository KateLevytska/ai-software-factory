/** The column keys of the staff table: the page reads each cell by its key, the API sorts by the contract's own names (`StaffSort`). */
export enum StaffColumn {
  Name = 'name',
  Email = 'email',
  Role = 'role',
  Hotel = 'hotel',
  CreatedAt = 'createdAt',
  Status = 'status',
  LastSignIn = 'lastSignIn',
}
