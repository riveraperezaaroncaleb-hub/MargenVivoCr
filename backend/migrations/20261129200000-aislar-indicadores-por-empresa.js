'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const indices = await queryInterface.showIndex('indicadores_economicos');
    const unicoGlobal = indices.find(
      (indice) => indice.unique && indice.fields.length === 1 && indice.fields[0].attribute === 'fecha_referencia'
    );
    if (unicoGlobal) {
      await queryInterface.removeIndex('indicadores_economicos', unicoGlobal.name);
    }
    await queryInterface.addIndex('indicadores_economicos', ['id_empresa', 'fecha_referencia'], {
      name: 'uq_indicadores_empresa_fecha',
      unique: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('indicadores_economicos', 'uq_indicadores_empresa_fecha');
    await queryInterface.addIndex('indicadores_economicos', ['fecha_referencia'], {
      name: 'indicadores_economicos_fecha_referencia',
      unique: true,
    });
  },
};
