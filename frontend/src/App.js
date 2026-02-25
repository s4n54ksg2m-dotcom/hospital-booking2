import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Form, Button, Card, Tabs, Tab, Alert, Spinner } from 'react-bootstrap';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

function App() {
  const [hospitals, setHospitals] = useState([]);
  const [procedures, setProcedures] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);

  const [formData, setFormData] = useState({
    patientName: '',
    patientPhone: '',
    hospitalId: '',
    procedureId: '',
    doctorId: '',
    date: null
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [hospitalsRes, proceduresRes, appointmentsRes] = await Promise.all([
        axios.get(`${API_URL}/hospitals`),
        axios.get(`${API_URL}/procedures`),
        axios.get(`${API_URL}/appointments`)
      ]);
      setHospitals(hospitalsRes.data);
      setProcedures(proceduresRes.data);
      setAppointments(appointmentsRes.data);
      setLoading(false);
    } catch (error) {
      console.error('Error loading data:', error);
      setMessage({ type: 'danger', text: 'Ошибка загрузки данных. Убедитесь, что сервер запущен.' });
      setLoading(false);
    }
  };

  const loadDoctors = async (hospitalId, procedureId) => {
    try {
      const params = {};
      if (hospitalId) params.hospitalId = hospitalId;
      if (procedureId) params.procedureId = procedureId;
      
      const res = await axios.get(`${API_URL}/doctors`, { params });
      setDoctors(res.data);
    } catch (error) {
      console.error('Error loading doctors:', error);
    }
  };

  const loadAvailableSlots = async (doctorId, date) => {
    if (doctorId && date) {
      try {
        const formattedDate = date.toISOString().split('T')[0];
        const res = await axios.get(`${API_URL}/available-slots`, {
          params: { doctorId, date: formattedDate }
        });
        setAvailableSlots(res.data);
      } catch (error) {
        console.error('Error loading available slots:', error);
      }
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));

    if (name === 'hospitalId' || name === 'procedureId') {
      loadDoctors(
        name === 'hospitalId' ? value : formData.hospitalId,
        name === 'procedureId' ? value : formData.procedureId
      );
    }
  };

  const handleDateChange = (date) => {
    setFormData(prev => ({ ...prev, date }));
    if (formData.doctorId) {
      loadAvailableSlots(formData.doctorId, date);
    }
  };

  const handleDoctorChange = (e) => {
    const value = e.target.value;
    setFormData(prev => ({ ...prev, doctorId: value }));
    if (formData.date) {
      loadAvailableSlots(value, formData.date);
    }
  };

  const handleTimeSlotClick = (time) => {
    const date = formData.date;
    const [hours, minutes] = time.split(':');
    date.setHours(parseInt(hours), parseInt(minutes), 0);
    setFormData(prev => ({ ...prev, date }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.patientName || !formData.patientPhone || !formData.hospitalId || 
        !formData.procedureId || !formData.doctorId || !formData.date) {
      setMessage({ type: 'danger', text: 'Пожалуйста, заполните все поля' });
      return;
    }

    setSubmitting(true);

    try {
      await axios.post(`${API_URL}/appointments`, {
        ...formData,
        hospitalId: parseInt(formData.hospitalId),
        procedureId: parseInt(formData.procedureId),
        doctorId: parseInt(formData.doctorId),
        date: formData.date.toISOString()
      });
      
      setMessage({ type: 'success', text: 'Запись успешно создана!' });
      setFormData({
        patientName: '',
        patientPhone: '',
        hospitalId: '',
        procedureId: '',
        doctorId: '',
        date: null
      });
      setDoctors([]);
      setAvailableSlots([]);
      loadData();
      
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      setMessage({ 
        type: 'danger', 
        text: error.response?.data?.error || 'Ошибка при создании записи' 
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAppointment = async (id) => {
    if (window.confirm('Вы уверены, что хотите удалить эту запись?')) {
      try {
        await axios.delete(`${API_URL}/appointments/${id}`);
        setMessage({ type: 'success', text: 'Запись успешно удалена!' });
        loadData();
        setTimeout(() => setMessage(null), 2000);
      } catch (error) {
        setMessage({ type: 'danger', text: 'Ошибка при удалении записи' });
      }
    }
  };

  const seedDatabase = async () => {
    try {
      await axios.post(`${API_URL}/seed`);
      setMessage({ type: 'success', text: 'База данных успешно заполнена!' });
      loadData();
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      setMessage({ type: 'danger', text: 'Ошибка при заполнении базы данных' });
    }
  };

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '100vh' }}>
        <Spinner animation="border" role="status" variant="primary">
          <span className="visually-hidden">Загрузка...</span>
        </Spinner>
      </div>
    );
  }

  return (
    <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', minHeight: '100vh', padding: '2rem 0' }}>
      <Container>
        <Card className="app-container">
          <div className="header">
            <h1>🏥 Запись на приём</h1>
            <p>Выберите больницу, процедуру и удобное время</p>
          </div>
          
          <Card.Body>
            {message && (
              <Alert variant={message.type} dismissible onClose={() => setMessage(null)}>
                {message.text}
              </Alert>
            )}

            <Tabs defaultActiveKey="booking" className="mb-4">
              <Tab eventKey="booking" title="📝 Запись на приём">
                <Form onSubmit={handleSubmit}>
                  <Row className="mb-3">
                    <Col md={6}>
                      <Form.Group className="mb-3">
                        <Form.Label>ФИО пациента</Form.Label>
                        <Form.Control
                          type="text"
                          name="patientName"
                          value={formData.patientName}
                          onChange={handleChange}
                          placeholder="Иванов Иван Иванович"
                        />
                      </Form.Group>
                    </Col>
                    <Col md={6}>
                      <Form.Group className="mb-3">
                        <Form.Label>Телефон</Form.Label>
                        <Form.Control
                          type="tel"
                          name="patientPhone"
                          value={formData.patientPhone}
                          onChange={handleChange}
                          placeholder="+7 (999) 123-45-67"
                        />
                      </Form.Group>
                    </Col>
                  </Row>

                  <Row className="mb-3">
                    <Col md={6}>
                      <Form.Group className="mb-3">
                        <Form.Label>Больница</Form.Label>
                        <Form.Select
                          name="hospitalId"
                          value={formData.hospitalId}
                          onChange={handleChange}
                        >
                          <option value="">Выберите больницу</option>
                          {hospitals.map(hospital => (
                            <option key={hospital.id} value={hospital.id}>
                              {hospital.name}
                            </option>
                          ))}
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col md={6}>
                      <Form.Group className="mb-3">
                        <Form.Label>Процедура</Form.Label>
                        <Form.Select
                          name="procedureId"
                          value={formData.procedureId}
                          onChange={handleChange}
                        >
                          <option value="">Выберите процедуру</option>
                          {procedures.map(procedure => (
                            <option key={procedure.id} value={procedure.id}>
                              {procedure.name} - {procedure.price} ₽ ({procedure.duration} мин)
                            </option>
                          ))}
                        </Form.Select>
                      </Form.Group>
                    </Col>
                  </Row>

                  <Row className="mb-3">
                    <Col md={6}>
                      <Form.Group className="mb-3">
                        <Form.Label>Врач</Form.Label>
                        <Form.Select
                          name="doctorId"
                          value={formData.doctorId}
                          onChange={handleDoctorChange}
                          disabled={!doctors.length}
                        >
                          <option value="">Выберите врача</option>
                          {doctors.map(doctor => (
                            <option key={doctor.id} value={doctor.id}>
                              {doctor.name} - {doctor.specialization}
                            </option>
                          ))}
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col md={6}>
                      <Form.Group className="mb-3">
                        <Form.Label>Дата</Form.Label>
                        <DatePicker
                          selected={formData.date}
                          onChange={handleDateChange}
                          dateFormat="dd.MM.yyyy"
                          minDate={new Date()}
                          className="form-control"
                          placeholderText="Выберите дату"
                          filterDate={date => date.getDay() !== 0}
                        />
                      </Form.Group>
                    </Col>
                  </Row>

                  {formData.date && formData.doctorId && (
                    <Row className="mb-3">
                      <Col md={12}>
                        <Form.Group className="mb-3">
                          <Form.Label>Доступное время</Form.Label>
                          <div className="d-flex flex-wrap gap-2">
                            {availableSlots.length > 0 ? (
                              availableSlots.map((slot, index) => (
                                <Button
                                  key={index}
                                  variant={formData.date && 
                                    formData.date.getHours() === parseInt(slot.split(':')[0]) && 
                                    formData.date.getMinutes() === parseInt(slot.split(':')[1]) 
                                    ? 'primary' : 'outline-primary'}
                                  onClick={() => handleTimeSlotClick(slot)}
                                  size="sm"
                                >
                                  {slot}
                                </Button>
                              ))
                            ) : (
                              <span className="text-muted">Нет доступных слотов на выбранную дату</span>
                            )}
                          </div>
                        </Form.Group>
                      </Col>
                    </Row>
                  )}

                  <div className="text-center">
                    <Button type="submit" variant="primary" size="lg" disabled={submitting}>
                      {submitting ? 'Создание записи...' : 'Записаться на приём'}
                    </Button>
                  </div>
                </Form>
              </Tab>

              <Tab eventKey="appointments" title="📋 Все записи">
                {appointments.length === 0 ? (
                  <div className="empty-state">
                    <h4>Записей пока нет</h4>
                    <p>Создайте первую запись на вкладке "Запись на приём"</p>
                  </div>
                ) : (
                  <div>
                    {appointments.map(appointment => (
                      <div key={appointment.id} className="appointment-card">
                        <Row>
                          <Col md={8}>
                            <h5>{appointment.procedure.name}</h5>
                            <p>
                              <strong>Врач:</strong> {appointment.doctor.name}
                            </p>
                            <p>
                              <strong>Больница:</strong> {appointment.doctor.hospital.name}
                            </p>
                            <p>
                              <strong>Пациент:</strong> {appointment.patientName}
                            </p>
                            <p className="mb-0">
                              <strong>Телефон:</strong> {appointment.patientPhone}
                            </p>
                          </Col>
                          <Col md={4} className="text-end d-flex flex-column justify-content-between">
                            <div>
                              <span className={`status-${appointment.status}`}>
                                {appointment.status === 'scheduled' && 'Запланировано'}
                                {appointment.status === 'completed' && 'Выполнено'}
                                {appointment.status === 'cancelled' && 'Отменено'}
                              </span>
                            </div>
                            <div>
                              <p className="mb-1">
                                <strong>
                                  {new Date(appointment.date).toLocaleString('ru-RU', {
                                    day: '2-digit',
                                    month: '2-digit',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  })}
                                </strong>
                              </p>
                              <Button 
                                variant="danger" 
                                size="sm"
                                onClick={() => handleDeleteAppointment(appointment.id)}
                              >
                                Удалить
                              </Button>
                            </div>
                          </Col>
                        </Row>
                      </div>
                    ))}
                  </div>
                )}
              </Tab>

              <Tab eventKey="admin" title="⚙️ Администрирование">
                <Card className="border-0 bg-light">
                  <Card.Body>
                    <h4 className="mb-3">Управление базой данных</h4>
                    <p className="text-muted">
                      Нажмите кнопку ниже, чтобы заполнить базу данных тестовыми данными 
                      (больницы, врачи, процедуры).
                    </p>
                    <Button variant="success" onClick={seedDatabase}>
                      🗄️ Заполнить базу данных
                    </Button>
                  </Card.Body>
                </Card>
              </Tab>
            </Tabs>
          </Card.Body>
        </Card>
      </Container>
    </div>
  );
}

export default App;