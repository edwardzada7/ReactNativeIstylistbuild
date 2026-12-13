// Remembers whether the signed-in provider is a content creator, so page guides can use creator wording.
// The provider dashboard sets it once it knows the account type.
let creator = false;
export const setIsCreator = (v: boolean) => { creator = v; };
export const getIsCreator = () => creator;
