/** Schema options giving every API document the same public shape. */
export const publicJSON = {
  virtuals: true,
  versionKey: false,
  transform: (_doc, ret) => {
    delete ret._id;
    delete ret.owner;
    delete ret.passwordHash;
    delete ret.submissionId;
    return ret;
  },
};
