let isSalesActive = true;

module.exports = {
  getIsSalesActive: () => isSalesActive,
  setIsSalesActive: (val) => {
    isSalesActive = val;
  }
};
