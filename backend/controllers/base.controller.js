const { Op } = require('sequelize');
const { error, success, paginate } = require('../utils/response');

class BaseController {
  constructor(model, options = {}) {
    this.model = model;
    this.options = {
      allowedFilters: [],
      searchFields: [],
      include: [],
      ...options,
    };
  }

  /**
   * Get all records with pagination and filtering
   */
  async getAll(req, res, next) {
    try {
      const { page = 1, limit = 10, search, ...filters } = req.query;
      const offset = (page - 1) * limit;

      // Build where clause
      const where = {};

      // Apply filters
      Object.entries(filters).forEach(([key, value]) => {
        if (this.options.allowedFilters.includes(key)) {
          where[key] = value;
        }
      });

      // Apply search
      if (search && this.options.searchFields.length > 0) {
        where[Op.or] = this.options.searchFields.map(field => ({
          [field]: { [Op.like]: `%${search}%` },
        }));
      }

      // Query database
      const result = await this.model.findAndCountAll({
        where,
        include: this.options.include,
        limit: parseInt(limit, 10),
        offset: parseInt(offset, 10),
        order: [['created_at', 'DESC']],
      });

      res.json(
        paginate(result.rows, {
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          total: result.count,
        })
      );
    } catch (err) {
      next(err);
    }
  }

  /**
   * Get a single record by ID
   */
  async getById(req, res, next) {
    try {
      const { id } = req.params;
      const record = await this._findById(id);

      if (!record) {
        return res.status(404).json(
          error(`${this.model.name} not found`, 404)
        );
      }

      res.json(success(record));
    } catch (err) {
      next(err);
    }
  }

  /**
   * Create a new record
   */
  async create(req, res, next) {
    const transaction = await this.model.sequelize.transaction();
    try {
      const data = req.body;
      const record = await this.model.create(data, { transaction });
      
      await transaction.commit();
      
      res.status(201).json(
        success(record, `${this.model.name} created successfully`, 201)
      );
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  /**
   * Update a record
   */
  async update(req, res, next) {
    const transaction = await this.model.sequelize.transaction();
    try {
      const { id } = req.params;
      const updates = req.body;
      
      const record = await this._findById(id);
      if (!record) {
        await transaction.rollback();
        return res.status(404).json(
          error(`${this.model.name} not found`, 404)
        );
      }

      await record.update(updates, { transaction });
      await transaction.commit();
      
      res.json(
        success(record, `${this.model.name} updated successfully`)
      );
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  /**
   * Delete a record
   */
  async delete(req, res, next) {
    const transaction = await this.model.sequelize.transaction();
    try {
      const { id } = req.params;
      const record = await this._findById(id);
      
      if (!record) {
        await transaction.rollback();
        return res.status(404).json(
          error(`${this.model.name} not found`, 404)
        );
      }

      await record.destroy({ transaction });
      await transaction.commit();
      
      res.json(
        success(null, `${this.model.name} deleted successfully`)
      );
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  /**
   * Helper method to find a record by ID with proper error handling
   */
  async _findById(id, options = {}) {
    const record = await this.model.findByPk(id, {
      include: this.options.include,
      ...options,
    });
    return record;
  }
}

module.exports = BaseController;
