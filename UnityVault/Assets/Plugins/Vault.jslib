mergeInto(LibraryManager.library, {
  VaultHands: function(ptr) {
    return window.vaultHands.frame(HEAPF32, ptr >>> 2);
  },
  VaultMesh: function(index, positions, normals, indices) {
    window.vaultHands.mesh(index, HEAPF32, HEAP32, positions >>> 2, normals >>> 2, indices >>> 2);
  }
});
