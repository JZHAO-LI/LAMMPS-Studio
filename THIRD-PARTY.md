# Third-party software and data

The MIT license in LICENSE covers the original Studio workbench. Third-party software, publications, parameter sets and local models retain their own terms. Developer credits for the Studio interface are xjtuwhy and GPT6.3. This workbench is independent of the LAMMPS project.

## Windows packages

The installer and portable archive ship two standalone executables (serial and MS-MPI) built from upstream commit [9792f6a](https://github.com/lammps/lammps/tree/9792f6a9a32517780a8276c8ab201f17cae37d6b) without source edits. Download LAMMPS-10Sep2025-source.zip from the same release. Build commands are in .github/workflows/solver.yml and .github/workflows/mpi.yml. See runtime/lammps/LICENSE.txt and README.txt for LAMMPS terms and runtime/lammps/manifest.json for hashes. [LAMMPS license information](https://docs.lammps.org/Intro_opensource.html).

Node.js is included with its LICENSE and README.md under runtime/node. Windows and the web browser are provided by the user. Microsoft MPI is required for parallel runs. The optional runtime installer is downloaded directly from Microsoft after the user selects it. Studio source archives omit all runtime binaries.

## Material data

Cu_mishin1.eam.alloy is the copy in the Potentials folder of the LAMMPS 30 Sep 2026 Windows package, unchanged (Y. Mishin et al., Phys. Rev. B 63, 224106 (2001), contributed by G. Ziegenhain). The copper–carbon Morse parameters in potentials/catalog.json (D 0.1063 eV, α 1.8071 1/Å, r0 2.3386 Å, cut-off 6.5 Å) are taken from Table 2 of J. Shi, Y. Wang and X. Yang, Nanoscale Research Letters 8, 500 (2013), https://doi.org/10.1186/1556-276X-8-500, an open-access article under CC BY 2.0.

The ten redistributed potential data files come from the LAMMPS distribution. Preserve the file headers, citations, potentials/README.txt and potentials/LICENSE.txt. Check individual files for applicable terms and suitability for the chosen materials. The original researcher's local reaxff.si_o_h has not been cleared for redistribution. The packager omits the file and keeps a catalog entry as an installation point. Do not redistribute private simulation folders, which may contain copies of user-provided parameter files.

